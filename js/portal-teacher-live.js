/* Mentor portal for a REAL approved teacher (server-verified role, see CHAUTH.role === 'teacher').
   It talks ONLY to /api/teacher, which lets a teacher read and write their OWN course requests and see their
   OWN live courses — never anyone else's, and never admin-only actions (approve / reject / go live). Those stay
   with the admin panel, which already reviews the same course_requests collection. The demo teacher portal
   (js/portal-teacher.js, TID='t01') is left untouched for the public preview; this file wraps only the one
   shared piece it reuses, PX.FORMS.newcourse, so a real teacher's course form saves to the database instead of
   the demo's in-memory list. Everything else here is the real mentor's own shell and views. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const bn = () => (window.CH && CH.lang() === 'bn');
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = o => esc(CH.L(o));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const money = x => (window.CH ? CH.money(x) : '৳' + x);
  const mny = x => '৳' + n(Math.round(+x || 0));   /* whole taka, for money shown in tables and sums */
  const fd = s => (PX.fd ? PX.fd(s) : esc(s));
  /* a finished submit / save: the shared done-popup (falls back to the small notice) */
  const OK = (m, o) => (window.CHOK ? window.CHOK(m, o) : A.notify(m, false));

  /* one place holds everything /api/teacher returns; cleared after any save so the next view reloads */
  const S = { data: null, loading: false, err: '', saving: false };
  let editVer = { id: '', version: 0 };   /* version of the request currently being edited (the form cannot carry it) */

  /* applied to teach, not approved yet: the applicant may look around the whole portal, but cannot create or change anything */
  const isPending = () => !!(A.user && A.role === 'student' && A.teacherPending);
  const pendingNote = () => A.notify(T('আপনার ভেরিফিকেশন এখনো চলছে, অনুগ্রহ করে অপেক্ষা করুন। ভেরিফিকেশন সম্পূর্ণ হলে আপনার পোর্টাল চালু হয়ে যাবে।', 'Your verification is still in progress — please wait. Your portal goes live as soon as it is complete.'), true);
  const EMPTY = () => ({ ok: true, teacher: { id: A.user.id, name: A.user.name || A.user.email || '' }, requests: [], courses: [], profile: {}, coupons: [], payout: null, payoutReqs: [], payouts: [], notices: [], tickets: [], refcode: '', refBalance: 0,
    sessions: [], rows: [], policies: [], zoom: { configured: false, account_id: '', client_id: '' } });
  const api = async (path, body) => {
    if (isPending()) {
      const supportOp = body && (body.op === 'ticket' || body.op === 'ticketreply');
      if (body && !supportOp) return { status: 403, j: { ok: false, code: 'PENDING' } };
      if (supportOp) return call('/api/me', body);                       /* an applicant is a student account: tickets go through /api/me */
      if (path !== '/api/teacher') return { status: 200, j: EMPTY() };
      const [tk0, ap] = await Promise.all([call('/api/me?inbox=tickets'), call('/api/me?view=application')]);
      const j = EMPTY();
      if (tk0.status === 200 && tk0.j && tk0.j.ok) j.tickets = tk0.j.tickets || [];
      if (ap.status === 200 && ap.j && ap.j.ok) j.application = ap.j.application || null;
      return { status: 200, j };
    }
    return call(path, body);
  };
  const call = async (path, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };
  if (PX.room) PX.room.use('t', b => api('/api/teacher', Object.assign({ op: 'room' }, b)));
  const load = async () => {
    if (S.loading) return; S.loading = true; S.err = '';
    const r = await api('/api/teacher');
    S.loading = false;
    if (r.status === 200 && r.j && r.j.ok) S.data = r.j; else { S.data = null; S.err = r.status === 403 ? 'forbidden' : r.status === 401 ? 'login' : 'load'; }
    if (/^#t-/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const errMsg = code => code === 'forbidden' ? T('আপনার অ্যাকাউন্ট মেন্টর পোর্টালের জন্য অনুমোদিত নয়।', 'Your account is not allowed to use the mentor portal.')
    : code === 'login' ? T('সেশন শেষ। অনুগ্রহ করে আবার লগইন করুন।', 'Session expired. Please log in again.')
    : T('ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Please check your connection and try again.');

  const msg = (title, text, retry) => `<div class="card adm-msg"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${retry ? `<p><button class="btn btn-o" type="button" data-tl="retry">${T('আবার চেষ্টা করুন', 'Try again')}</button></p>` : ''}</div>`;
  const LOADING = () => `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
  /* start loading when needed; returns { d } with the data, or { html } to show meanwhile */
  const need = () => { if (!S.data && !S.err && !S.loading) setTimeout(load, 0); return S.err ? { html: msg(S.err === 'load' ? T('লোড করা যায়নি', 'Could not load') : T('প্রবেশাধিকার সমস্যা', 'Access problem'), errMsg(S.err), S.err === 'load') } : S.data ? { d: S.data } : { html: LOADING() }; };

  /* class sessions live in their own store (a different endpoint: /api/admin/sessions, teacher-scoped on the server) */
  const SCH = { loaded: false, loading: false, rows: [], err: '', zoom: null };
  const loadSessions = async () => {
    if (SCH.loading) return; SCH.loading = true; SCH.err = '';
    const [r, z] = await Promise.all([api('/api/admin/sessions'), api('/api/admin/sessions?zoom=1')]);
    SCH.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { SCH.rows = r.j.sessions || []; SCH.video = r.j.video || {}; SCH.links = r.j.links || {}; SCH.loaded = true; }
    /* who opened the Join link of each class (extra: the schedule still shows without it) */
    if (SCH.loaded && !isPending()) api('/api/teacher', { op: 'room', act: 'attendance' }).then(q => { if (q.status === 200 && q.j && q.j.ok) { SCH.joined = q.j.joined || {}; if (/^#t-schedule/.test(location.hash) && PX.refresh && !document.querySelector('.pt-body input:focus')) PX.refresh(); } });
    else SCH.err = r.status === 403 ? 'forbidden' : r.status === 401 ? 'login' : 'load';
    SCH.zoom = (z.status === 200 && z.j && z.j.ok) ? z.j : { configured: false };
    if (/^#t-(schedule|home)/.test(location.hash) && PX.refresh) PX.refresh();
  };

  /* ---------- draft auto-save for the course form ----------
     The course form takes a while to fill in, so we keep a per-teacher, per-target draft in this browser's
     localStorage, written on every keystroke. A page refresh, a tab switch or navigating away no longer loses the
     work. The draft is cleared when the course is saved/submitted, or when the teacher chooses to discard it. */
  const draftKey = form => 'chaatro_tdraft_' + (A.user ? A.user.id : '') + '_' + ((form.dataset.id || '').trim() || 'new');
  const serializeForm = form => {
    const d = { fields: {}, checks: {}, radios: {} };
    Array.prototype.forEach.call(form.elements, el => {
      const name = el.name; if (!name) return;
      if (el.type === 'checkbox') d.checks[name + '|' + el.value] = el.checked;
      else if (el.type === 'radio') { if (el.checked) d.radios[name] = el.value; }
      else if (el.type !== 'file' && el.type !== 'submit' && el.type !== 'button') d.fields[name] = el.value;
    });
    return d;
  };
  /* did the teacher actually enter something worth keeping (not just the default program/weeks/etc.)? */
  const draftMeaningful = d => {
    if (!d) return false;
    const f = d.fields || {};
    if ((f.title || '').trim() || (f.desc || '').trim() || (f.time || '').trim() || (f.video || '').trim() || (f.thumb || '').trim()) return true;
    if (Object.keys(f).some(k => /_[adf]$/.test(k) && String(f[k] || '').trim())) return true;
    if (Object.keys(d.checks || {}).some(k => d.checks[k] && (k.indexOf('days|') === 0 || /_on\|/.test(k)))) return true;
    return false;
  };
  const curForm = () => document.querySelector('form[data-pf="newcourse"]');
  const saveDraft = form => { try { const d = serializeForm(form), k = draftKey(form); if (draftMeaningful(d)) localStorage.setItem(k, JSON.stringify(d)); else localStorage.removeItem(k); } catch (e) { /* quota / private mode: ignore */ } };
  const clearDraft = form => { try { localStorage.removeItem(draftKey(form)); } catch (e) {} };
  const restoreDraft = () => {
    const form = curForm(); if (!form || form.__draftDone) return; form.__draftDone = true;
    let d; try { d = JSON.parse(localStorage.getItem(draftKey(form)) || 'null'); } catch (e) { d = null; }
    if (!draftMeaningful(d)) return;
    Array.prototype.forEach.call(form.elements, el => {
      const name = el.name; if (!name) return;
      if (el.type === 'checkbox') { const v = d.checks[name + '|' + el.value]; if (v !== undefined) el.checked = !!v; }
      else if (el.type === 'radio') { if (d.radios[name] !== undefined) el.checked = (el.value === d.radios[name]); }
      else if (el.type !== 'file' && el.type !== 'submit' && el.type !== 'button' && d.fields[name] !== undefined) el.value = d.fields[name];
    });
    /* redraw the parts the form builds itself: which pricing block shows, the thumbnail and the video preview */
    const fr = form.querySelector('input[name=formats]:checked'); if (fr && PX.CHG && PX.CHG.ctsel) { try { PX.CHG.ctsel(fr); } catch (e) {} }
    const th = form.querySelector('input[name=thumb]'), tp = form.querySelector('[data-thp]'); if (th && th.value && tp) tp.innerHTML = '<img src="' + th.value + '" alt="">';
    const vd = form.querySelector('input[name=video]'); if (vd && vd.value && window.CH && CH.ytId) { const fl = vd.closest('.fld'), box = fl && fl.querySelector('[data-ytp]'); if (box) box.innerHTML = CH.ytId(vd.value) ? CH.player(vd.value, '', '') : ''; }
    if (PX.ccRebuild) { try { PX.ccRebuild(); } catch (e) {} }   /* rebuild the course-content builder from the restored hidden field */
    const ms = form.querySelector('select[name=program], select[name=subject]'); if (ms && PX.CHG && PX.CHG.othersel) { form.querySelectorAll('select[data-pc=othersel]').forEach(s => { try { PX.CHG.othersel(s); } catch (e) {} }); }
    if (!form.querySelector('.tdraft-note')) {
      const note = document.createElement('div'); note.className = 'alert info tdraft-note';
      note.innerHTML = '<div><b>' + T('সংরক্ষিত খসড়া ফিরিয়ে আনা হয়েছে', 'Restored your saved draft') + '</b><p>' + T('আগে যা লিখেছিলেন তা এখানে আছে। নতুন করে শুরু করতে চাইলে পাশের বোতামে চাপুন।', 'What you had typed is back. Use the button to start fresh.') + '</p></div><button class="btn btn-o btn-sm" type="button" data-tl="draft-discard">' + T('খসড়া মুছুন', 'Discard draft') + '</button>';
      form.insertBefore(note, form.firstChild);
    }
  };
  const onFormEdit = e => { if (!(A.user && A.role === 'teacher') || !/^#t-(new|edit)/.test(location.hash)) return; const f = e.target.closest && e.target.closest('form[data-pf="newcourse"]'); if (f) saveDraft(f); };
  document.addEventListener('input', onFormEdit, true);
  document.addEventListener('change', onFormEdit, true);

  const reqs = d => (d.requests || []).map(r => Object.assign({ _id: r.id, _v: r.version }, r.data));
  const byStatus = (rows, st) => rows.filter(r => r.status === st);

  /* ---------- views ---------- */
  /* the top of the dashboard: the next class with one big Start button, and a red note for a course whose own link is missing */
  const nextCard = d => {
    const NX = PX.nextClass, cs = d.courses || [];
    if (!NX || !cs.length || isPending()) return '';
    if (!SCH.loaded && !SCH.err && !SCH.loading) setTimeout(loadSessions, 0);
    if (!SCH.loaded) return '';
    const td = NX.today(), title = cid => { const c = cs.find(x => x.id === cid); return c ? L(c.title) : esc(cid); };
    const coming = cid => SCH.rows.some(x => x.course_id === cid && x.status === 'scheduled' && x.date >= td);
    /* a course that runs on the mentor's own link, has classes coming, and no link saved: students could not get in */
    const todo = cs.filter(c => { const v = (SCH.video || {})[c.id]; return v && v.mode === 'link' && !((SCH.links || {})[c.id] || {}).mode && coming(c.id); })
      .map(c => `<div class="alert bad" data-nx-nolink>${PX.ic('close')}<div><b>${T('ক্লাস লিংক দেওয়া নেই: ', 'Class link missing: ')}${title(c.id)}</b><p>${T('লিংক না দিলে স্টুডেন্টরা ক্লাসে ঢুকতে পারবে না। আপনার Google Meet লিংকটি একবার বসিয়ে দিন।', 'Students cannot join until you add it. Paste your Google Meet link once.')}</p></div><a class="btn btn-p btn-sm" href="#t-classlink">${T('লিংক দিন', 'Add the link')}</a></div>`).join('');
    const s = NX.pick(SCH.rows);
    if (!s) return todo + NX.none('t', T('কোর্সে শুরুর তারিখ, ক্লাসের দিন ও সময় থাকলে ক্লাসগুলো এখানে দেখাবে।', 'Your classes appear here once a course has a start date, class days and a time.'));
    return todo + NX.card({ who: 't', title: title(s.course_id), date: s.date, time: s.start_time || '', mins: s.duration_min || 60, makeup: !!s.makeup, href: s.join_url || '',
      open: NX.openNow(s.date, s.start_time || '', s.duration_min || 60), opensAt: s.date === td ? NX.opensAt(s.start_time || '') : '',
      noLink: `<a class="btn btn-p" href="#t-classlink">${T('ক্লাস লিংক দিন', 'Add the class link')}</a><small class="soft">${T('এই ক্লাসের লিংক এখনো দেওয়া হয়নি', 'This class has no link yet')}</small>` });
  };
  const homeView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d, rows = reqs(d);
    const live = (d.courses || []).filter(c => c.state !== 'off').length, off = (d.courses || []).length - live;
    const review = byStatus(rows, 'review').length, draft = byStatus(rows, 'draft').length, rej = byStatus(rows, 'rejected').length;
    const kl = (href, html) => `<a class="kpi-l" href="${href}">${html}</a>`;
    const hasCourse = (d.courses || []).length + rows.length > 0;
    const kpis = `<div class="kpis">${kl('#t-courses', UI.kpi(T('লাইভ কোর্স', 'Live courses'), n(live)))}${kl('#t-courses', UI.kpi(T('খসড়া', 'Drafts'), n(draft)))}${kl('#t-courses', UI.kpi(T('রিভিউয়ে', 'In review'), n(review), '', review ? 'warn' : ''))}${rej ? kl('#t-courses', UI.kpi(T('বাতিল', 'Rejected'), n(rej), '', 'bad')) : ''}</div>`;
    const alerts = (review ? `<div class="alert warn">${PX.ic('clock')}<div><b>${T('অ্যাডমিন রিভিউয়ের অপেক্ষায়', 'Awaiting admin review')}</b><p>${T(n(review) + 'টি কোর্স অনুমোদনের অপেক্ষায় আছে।', n(review) + ' course request(s) pending approval.')}</p></div><a class="btn btn-o btn-sm" href="#t-courses">${T('দেখুন', 'View')}</a></div>` : '')
      + (rej ? `<div class="alert bad">${PX.ic('close')}<div><b>${T('বাতিল হওয়া কোর্স', 'Rejected course requests')}</b><p>${T(n(rej) + 'টি কোর্স বাতিল হয়েছে — কারণ দেখে সম্পাদনা করে আবার জমা দিন।', n(rej) + ' request(s) were rejected — see the reason, edit and resubmit.')}</p></div><a class="btn btn-o btn-sm" href="#t-courses">${T('দেখুন', 'View')}</a></div>` : '');
    /* the teacher's own numbers (server-computed from real payments and payouts) */
    const st = d.stats;
    const money = !st ? '' : `<div class="kpis">`
      + kl('#t-students', UI.kpi(T('মোট এনরোলড স্টুডেন্ট', 'Students enrolled'), n(st.students), T(n(st.liveCourses) + 'টি চলমান কোর্স/ব্যাচে', 'across ' + n(st.liveCourses) + ' running course(s) / batch(es)')))
      + UI.kpi(T('মোট কোর্স বিক্রি', 'Total course sales'), mny(st.sales), T(n(st.orders) + 'টি পেমেন্ট', n(st.orders) + ' payment(s)'))
      + UI.kpi(T('এ মাসের বিক্রি', 'Sales this month'), mny(st.salesMonth))
      + (st.earned != null ? kl('#t-earnings', UI.kpi(T('আপনার আয় (শেয়ার ' + n(100 - st.sharePct) + '%)', 'Your earnings (' + n(100 - st.sharePct) + '% share)'), mny(st.earned),
        T('পেআউট পেজ →', 'Go to payouts →'), 'ok')) : '')
      + kl('#t-earnings', UI.kpi(T('পরিশোধ পেয়েছেন', 'Paid out to you'), mny(st.paid)))
      + (st.due != null ? kl('#t-earnings', UI.kpi(T('বাকি পাওনা', 'Still due to you'), mny(st.due), st.requested ? T('রিকোয়েস্ট করা: ', 'requested: ') + mny(st.requested) : '', st.due > 0 ? 'warn' : '')) : '')
      + `</div>` + (st.earned == null ? `<p class="soft">${T('আপনার আয়ের শেয়ার হার এখনো ঠিক করা হয়নি, তাই শুধু মোট বিক্রি দেখানো হচ্ছে।', 'Your earnings share has not been set yet, so only total sales are shown.')}</p>` : '');
    const per = !st || !st.perCourse.length ? '' : UI.card(T('কোর্স অনুযায়ী', 'By course'),
      UI.tbl([T('কোর্স', 'Course'), T('অবস্থা', 'Status'), T('স্টুডেন্ট', 'Students'), T('বিক্রি', 'Sales')], st.perCourse.map(x => [`<b>${L(x.title)}</b>`, UI.stChip(x.state === 'off' ? 'off' : 'live'), n(x.students), mny(x.sales)])),
      `<a class="btn btn-o btn-sm" href="#t-earnings">${T('আয় ও পেআউট', 'Earnings & payouts')}</a>`);
    /* top of the dashboard: Create course; the first-course journey is shown only until the mentor has made a course */
    const top = `<div class="onb-corner">${hasCourse ? '' : `<a class="btn btn-o btn-sm" href="#t-onboard">${T('প্রথম কোর্স লঞ্চ করুন ↗', 'Launch your first course ↗')}</a> `}<a class="btn btn-p btn-sm" href="${obLocked() ? '#t-onboard' : '#t-new'}">${PX.ic('plus')} ${T('কোর্স তৈরি করুন', 'Create course')}</a></div>`;
    /* the home page, top to bottom: greeting, next class, what needs attention, my courses as picture cards, unread messages
       and notices side by side, then the numbers */
    const H = PX.home; if (!H || isPending()) return top + nextCard(d) + kpis + money + alerts + per;
    const fresh = PX.room && PX.room.fresh ? PX.room.fresh() : {}, cs = d.courses || [], per1 = {}; ((st && st.perCourse) || []).forEach(x => { per1[x.id] = x; });
    const cards = H.courses(cs.map(c => ({ id: c.id, title: L(c.title), thumb: c.thumb, video: c.video, href: '#t-course-' + c.id, unread: fresh[c.id] || 0,
      chips: UI.stChip(c.state === 'off' ? 'off' : 'live'), sub: per1[c.id] ? n(per1[c.id].students) + ' ' + T('জন স্টুডেন্ট', 'student(s)') : '' })),
      { more: `<a class="dh-more" href="#t-courses">${T('সব কোর্স', 'All courses')}</a>`, empty: T('আপনার কোনো লাইভ কোর্স নেই। উপরের “কোর্স তৈরি করুন” বাটন দিয়ে শুরু করুন।', 'You have no live course yet. Start with the “Create course” button above.') });
    const un = H.unread(cs.map(c => ({ title: L(c.title), n: fresh[c.id] || 0, href: '#t-messages' })), !!(PX.room && PX.room.ready && PX.room.ready()), '#t-messages');
    const cname = cid => { const c = cs.find(x => x.id === cid); return c ? L(c.title) : esc(cid); };
    const nt = H.notices((d.notices || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).map(x => ({ title: x.title, course: cname(x.cid), date: fd(x.date), body: x.body })), true, '#t-notices', T('আপনি এখনো কোনো নোটিশ দেননি।', 'You have not posted a notice yet.'));
    /* every class this mentor can start in the next 7 days: course classes, make-up classes, free intro classes, webinars */
    const NX = PX.nextClass, td = NX.today(), lim = new Date(Date.parse(td + 'T00:00:00Z') + 7 * 86400000).toISOString().slice(0, 10), nowMs = Date.now();
    const endMs = (dt, tm, mins) => Date.parse(dt + 'T' + (/^\d{1,2}:\d{2}$/.test(tm || '') ? String(tm).padStart(5, '0') : '23:59') + ':00+06:00') + ((mins || 60) + 30) * 60000;
    const soon = (dt, tm, mins) => dt >= td && dt <= lim && nowMs <= endMs(dt, tm, mins);
    const items = [];
    (SCH.loaded ? SCH.rows : []).filter(x => x.status === 'scheduled' && soon(x.date, x.start_time, x.duration_min)).forEach(x => items.push({ kind: x.makeup ? T('মেকআপ', 'Make-up') : T('ক্লাস', 'Class'), tone: x.makeup ? 'mk' : 'cl', title: cname(x.course_id), date: x.date, time: x.start_time || '', mins: x.duration_min || 60, href: x.join_url || '', open: NX.openNow(x.date, x.start_time || '', x.duration_min || 60) }));
    const dm = PX.demoMine ? PX.demoMine() : { loaded: true, bookings: [] };
    dm.bookings.filter(b => b.status === 'booked' && soon(b.date, b.time, b.mins)).forEach(b => items.push({ kind: T('ইন্ট্রো ক্লাস', 'Intro class'), tone: 'in', title: L(b.ctitle), sub: esc(b.sname || ''), date: b.date, time: b.time, mins: b.mins,
      act: b.open ? `<button type="button" class="btn btn-p btn-sm" data-dm="join" data-id="${esc(b.id)}">${T('শুরু করুন', 'Start')}</button>` : `<button class="btn btn-p btn-sm" type="button" disabled data-cls-wait title="${T('ক্লাসের ১৫ মিনিট আগে খুলবে', 'Opens 15 minutes before the class')}">${T('শুরু করুন', 'Start')}</button>` }));
    const wb = PX.webMine ? PX.webMine() : { loaded: true, rows: [] };
    wb.rows.filter(w => (w.status === 'open' || w.status === 'closed') && !w.over && soon(w.date, w.time, w.dur)).forEach(w => items.push({ kind: T('ওয়েবিনার', 'Webinar'), tone: 'wb', title: esc(w.title), date: w.date, time: w.time, mins: w.dur || 60, href: w.join || w.link || '', open: NX.openNow(w.date, w.time, w.dur || 60),
      act: (w.join || w.link) ? '' : `<a class="btn btn-o btn-sm" href="#t-webinars">${T('ওয়েবিনার খুলুন', 'Open webinars')}</a>` }));
    const allCls = H.classes(items, SCH.loaded && dm.loaded && wb.loaded, '#t-schedule');
    const me = (S.data && S.data.profile && S.data.profile.name) || (A.user && A.user.name) || '';
    return H.hello(String(me).split(' ')[0], T('আজকের ক্লাস, কোর্স ও বার্তা এক নজরে।', 'Today\'s class, your courses and messages at a glance.')) + top + nextCard(d) + allCls + alerts + cards + H.two(un, nt) + kpis + money + per;
  };

  const reqRow = c => {
    const canEdit = c.status === 'draft' || c.status === 'rejected';
    const acts = canEdit
      ? `<a class="btn btn-o btn-sm" href="#t-edit-${esc(c._id)}">${T('সম্পাদনা', 'Edit')}</a> <button class="btn btn-o btn-sm danger" type="button" data-tl="del" data-id="${esc(c._id)}" data-ver="${c._v}">${T('মুছে ফেলুন', 'Delete')}</button>`
      : c.status === 'review'
        ? `<a class="btn btn-o btn-sm" href="#t-edit-${esc(c._id)}">${T('সম্পাদনা', 'Edit')}</a> <button class="btn btn-o btn-sm danger" type="button" data-tl="wd" data-id="${esc(c._id)}" data-ver="${c._v}">${T('রিকোয়েস্ট প্রত্যাহার', 'Withdraw')}</button>`
        : '';
    return [esc(c.title), fd(c.date), UI.stChip(c.status) + (c.status === 'rejected' && c.reason ? `<small class="soft"> ${esc(c.reason)}</small>` : ''), acts];
  };
  const requestsView = () => coursesView();

  const coursesView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d, cs = d.courses || [];
    const createBtn = obLocked() ? `<a class="btn btn-o btn-sm" href="#t-onboard" title="${T('আগে অনবোর্ডিং সম্পূর্ণ করুন', 'Finish your onboarding first')}">${PX.ic('shield')} ${T('অনবোর্ডিং সম্পূর্ণ করুন', 'Complete onboarding to create courses')}</a>` : `<a class="btn btn-p btn-sm" href="#t-new">${PX.ic('plus')} ${T('নতুন কোর্স তৈরি', 'Create course')}</a>`;
    const others = reqs(d).filter(x => x.status !== 'live');
    const reqCard = others.length ? UI.card(T('অনুমোদনের অপেক্ষায় / খসড়া / বাতিল', 'In review / drafts / rejected'), UI.tbl([T('কোর্স', 'Course'), T('তারিখ', 'Date'), T('অবস্থা', 'Status'), ''], others.map(reqRow))) : '';
    if (!cs.length) return UI.card(T('আমার কোর্স', 'My courses'), UI.empty(T('এখনো কোনো অনুমোদিত লাইভ কোর্স নেই। ডানের “নতুন কোর্স তৈরি” বাটন থেকে শুরু করুন।', 'No approved live courses yet. Start with the “Create course” button on the right.')), createBtn) + reqCard;
    /* the backing course request for each live course, so the teacher can edit it (edits go back to admin review) */
    const reqOf = {}; (d.requests || []).forEach(x => { if (x.data && x.data.liveId) reqOf[x.data.liveId] = { id: x.id, status: x.data.status }; });
    const days = ds => (ds || []).map(x => L(DAYS[x])).join(', ');
    /* the same card a course has on the website and in the student portal: thumbnail, tags, name, class time */
    const bnL = CH.lang() === 'bn', nameIn = (arr, id) => { const x = (arr || []).find(y => y.id === id); return x ? (bnL ? x.bn : x.en) : ''; };
    const MED = { bangla: ['বাংলা ভার্সন', 'Bangla version'], english: ['ইংলিশ ভার্সন', 'English version'], em: ['ইংলিশ মিডিয়াম', 'English medium'] };
    const subj = c => [(c.subject === 'other' && c.subjectOther) ? c.subjectOther : (typeof SUBJECTS !== 'undefined' ? nameIn(SUBJECTS, c.subject) : '')].concat(typeof SUBJECTS !== 'undefined' ? PX.moreSubs(c.subject, c.subjectsMore).map(x => nameIn(SUBJECTS, x)) : []).filter(Boolean).join(', ');
    const prog = c => (c.program === 'other' && c.programOther) ? c.programOther : (typeof PROGRAMS !== 'undefined' ? nameIn(PROGRAMS, c.program) : '');
    const tags = c => [typeof CTYPES !== 'undefined' && nameIn(CTYPES, (c.formats || [])[0]), c.kind === 'crash' && T('ক্র্যাশ কোর্স', 'Crash course'), c.medium && MED[c.medium] && T(MED[c.medium][0], MED[c.medium][1]), prog(c), subj(c)].filter(Boolean).map(x => `<span class="tag">${esc(x)}</span>`).join('');
    const art = c => (typeof c.thumb === 'string' && /^(data:image\/|https:\/\/|\/api\/public\?thumb=)/.test(c.thumb)) ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : `<span class="myc-ph">${esc((subj(c) || CH.L(c.title) || 'C').trim().charAt(0).toUpperCase())}</span>`;
    const card = c => {
      const rq = reqOf[c.id], pending = rq && rq.status === 'review';
      const when = PX.dayTimes(c) || [days(c.days), c.time ? (typeof c.time === 'object' ? L(c.time) : esc(c.time)) : ''].filter(Boolean).join(' · ');
      return `<div class="myc"><a class="myc-top" href="#t-course-${esc(c.id)}" title="${T('কোর্সটি খুলুন', 'Open this course')}">${art(c)}${c.state === 'off' ? `<em class="myc-off">${T('নতুন ভর্তি বন্ধ', 'Closed to new students')}</em>` : ''}</a>
        <div class="myc-body"><div class="tags">${tags(c)}</div><b class="myc-t"><a href="#t-course-${esc(c.id)}">${L(c.title)}</a></b>
          ${when ? `<small class="myc-w">${CH.ic('calendar')}${when}</small>` : ''}
          <small class="myc-w">${CH.ic('users')}${n(c.enrolled || 0)} ${T('জন এনরোলড', 'enrolled')}${c.weeks ? ' · ' + n(c.weeks) + ' ' + T('সপ্তাহ', 'weeks') : ''}</small>
          <div class="myc-acts">${UI.stChip(c.state === 'off' ? 'off' : 'live')}${pending ? ' ' + UI.chip(T('এডিট অনুমোদনের অপেক্ষায়', 'Edit awaiting approval'), 'warn') : ''}${rq ? ` <a class="btn btn-o btn-sm" href="#t-edit-${esc(rq.id)}">${PX.ic('edit')} ${T('এডিট', 'Edit')}</a>` : ''} <a class="btn btn-p btn-sm" href="#t-course-${esc(c.id)}">${T('ফাইল ও ক্লাস', 'Files & classes')}</a></div></div></div>`;
    };
    /* sections: the course itself is section 1; every other section is a course record that belongs to it */
    const kids = {}; cs.filter(c => c.parent).forEach(c => { (kids[c.parent] = kids[c.parent] || []).push(c); });
    const stu = {}; ((d.stats && d.stats.perCourse) || []).forEach(x => { stu[x.cid] = x.students || 0; });
    const cap = c => (c.formats || [])[0] === 'one' ? 1 : (+c.seats || 0);
    const secRow = (c, no, edit) => `<li><b>${T('সেকশন', 'Section')} ${n(no)}</b><span>${esc(PX.dayTimes(c) || [days(c.days), c.time ? (typeof c.time === 'object' ? L(c.time) : c.time) : ''].filter(Boolean).join(' · '))}</span><small>${T('শুরু', 'Starts')}: ${esc(c.start || '—')} · ${n(stu[c.id] || 0)} / ${n(cap(c))} ${T('জন', 'students')}</small>${edit ? `<button class="btn btn-o btn-sm" type="button" data-tl="secedit" data-id="${esc(c.id)}">${T('সম্পাদনা', 'Edit')}</button>` : ''}</li>`;
    const secPanel = c => { const ks = (kids[c.id] || []).sort((a, b) => (a.secNo || 0) - (b.secNo || 0)); return `<div class="secbox"><h4>${T('সেকশন', 'Sections')}</h4><ul>${secRow(c, 1, false)}${ks.map(k => secRow(k, k.secNo, true)).join('')}</ul>${obLocked() ? `<a class="btn btn-o btn-sm" href="#t-onboard">${T('সেকশন যোগ করতে অনবোর্ডিং সম্পূর্ণ করুন', 'Complete onboarding to add sections')}</a>` : `<button class="btn btn-p btn-sm" type="button" data-tl="secadd" data-id="${esc(c.id)}">${PX.ic('plus')} ${T('আরেকটি সেকশন যোগ করুন', 'Add another section')}</button>`}<p class="soft sm">${T('নতুন সেকশন অ্যাডমিন অনুমোদন ছাড়াই সাথে সাথে লাইভ হয়। দাম সব সেকশনে এক।', 'A new section goes live at once, with no admin approval. The price is the same in every section.')}</p></div>`; };
    return UI.card(T('অনুমোদিত লাইভ কোর্স', 'Approved live courses'), `<div class="mc-g">${cs.filter(c => !c.parent).map(c => `<div class="mc-cell">${card(c)}${secPanel(c)}</div>`).join('')}</div>`, createBtn) + reqCard
      + `<p class="soft">${T('লাইভ কোর্স এডিট করলে পরিবর্তন অ্যাডমিন অনুমোদনের পর সাইটে আপডেট হবে; ততক্ষণ আগের কোর্সটাই চালু থাকবে।', 'Editing a live course goes to admin approval; the current course stays live until the change is approved.')}</p>`;
  };

  const newView = () => { const r0 = need(); if (r0.html) return r0.html; if (obLocked()) return UI.card(T('নতুন কোর্স তৈরি', 'Create a course'), `<div class="alert warn"><div><b>${T('আগে অনবোর্ডিং সম্পূর্ণ করুন', 'Please finish your onboarding first')}</b><p>${T('ওয়েব প্রোফাইল ও মেন্টর্স কন্টেন্ট পূরণ করে “জমা দিন” চাপলে নতুন কোর্স তৈরির অপশন খুলবে।', 'Complete your Web profile and Mentor’s Content and press Submit. Then creating courses opens.')}</p></div></div><p><a class="btn btn-p btn-sm" href="#t-onboard">${T('অনবোর্ডিং গাইড', 'Onboarding guide')}</a> <a class="btn btn-o btn-sm" href="#t-profile">${T('আমার প্রোফাইল', 'My profile')}</a></p>`); return newBody(); };
  const newBody = () => UI.card(T('নতুন কোর্স তৈরি', 'Create a course'), `<p class="soft">${T('জমা দেওয়ার পর অ্যাডমিন অনুমোদন দিলে কোর্স সাইটে লাইভ হবে। আপনি চাইলে খসড়া হিসেবেও রাখতে পারেন।', 'Once an admin approves, the course goes live on the site. You can also keep it as a draft.')}</p>` + PX.courseForm(null, false));
  const editView = arg => {
    const r = need(); if (r.html) return r.html;
    const c = (r.d.requests || []).find(x => x.id === arg);
    if (!c) return msg(T('কোর্স পাওয়া যায়নি', 'Request not found'), T('এটি হয়তো অনুমোদিত হয়ে গেছে বা মুছে ফেলা হয়েছে।', 'It may have been approved or removed.'));
    editVer = { id: c.id, version: c.version };
    /* a course can be changed any time before the admin approves it, also while it is waiting in review */
    const note = c.data.status === 'review' ? `<p class="soft">${T('কোর্সটি এখন অ্যাডমিন রিভিউয়ে আছে। অনুমোদনের আগ পর্যন্ত আপনি পরিবর্তন করে আবার সেভ করতে পারবেন।', 'This course is in admin review. You can change it and save again until it is approved.')}</p>` : '';
    return UI.card(T('কোর্স সম্পাদনা', 'Edit course'), note + PX.courseForm(c.data, false));
  };

  /* the teacher's profile page. Everything on file is shown. Name, phone, bio and intro video are editable;
     the e-mail (Google account) and the facts the admin approved the application on — institution, department,
     year, district, subjects, experience — are read-only here. */
  let profEdit = false;
  const kv = (label, val, note) => `<div><dt>${label}</dt><dd>${val || '—'}${note ? ` <small class="mute">${note}</small>` : ''}</dd></div>`;
  /* ---------- the teacher's own public profile ("web profile") ----------
     Two tabs on the profile page: KYC & information (read-only, straight from the approved application) and
     Web profile (what the website shows, editable whenever they like). Qualifications, work and teaching
     experience and certifications are rows the teacher adds one after another, as many as they want. */
  const WB = [
    ['edu', T('শিক্ষাগত যোগ্যতা', 'Educational qualifications'), T('যেমন: বিএসসি (গণিত)', 'e.g. BSc in Mathematics'), T('প্রতিষ্ঠান', 'Institution'), 1],
    ['teach', T('শিক্ষকতার অভিজ্ঞতা', 'Teaching experience'), T('যেমন: সিনিয়র মেন্টর', 'e.g. Senior mentor'), T('প্রতিষ্ঠান', 'Institution'), 1],
    ['work', T('কর্ম অভিজ্ঞতা', 'Work experience'), T('পদের নাম', 'Job title'), T('প্রতিষ্ঠান', 'Organisation'), 1],
    ['certs', T('সনদ, অর্জন ও পুরস্কার', 'Certificates, Achievements & Awards'), T('সনদের নাম', 'Certificate name'), T('যে প্রতিষ্ঠান দিয়েছে', 'Issued by'), 0],
  ];
  const WORDS = [
    ['special', T('যে বিষয়ে দক্ষ', 'Specialities'), T('প্রতি লাইনে একটি — যেমন: অলিম্পিয়াড প্রস্তুতি', 'One per line — e.g. Olympiad coaching')],
    ['co', T('সহশিক্ষা কার্যক্রম', 'Co-curricular activities'), T('প্রতি লাইনে একটি — যেমন: বিতর্ক ক্লাবের মডারেটর', 'One per line — e.g. Debate club moderator')],
    ['interests', T('আগ্রহের বিষয়', 'Interests'), T('প্রতি লাইনে একটি', 'One per line')],
    ['hobbies', T('শখ', 'Hobbies'), T('প্রতি লাইনে একটি', 'One per line')],
  ];
  const wbRow = (k, x, withD) => `<div class="wb-row" data-row="1">
    <input class="wb-t" value="${esc((x && x.t) || '')}" maxlength="160" placeholder="${esc(WB.find(w => w[0] === k)[2])}" aria-label="${esc(WB.find(w => w[0] === k)[2])}">
    <input class="wb-o" value="${esc((x && x.o) || '')}" maxlength="160" placeholder="${esc(WB.find(w => w[0] === k)[3])}" aria-label="${esc(WB.find(w => w[0] === k)[3])}">
    <input class="wb-y" value="${esc((x && x.y) || '')}" maxlength="60" placeholder="${T('সময়কাল — যেমন ২০১৮–২০২২', 'Period — e.g. 2018–2022')}" aria-label="${T('সময়কাল', 'Period')}">
    ${withD ? `<textarea class="wb-d" rows="2" maxlength="400" placeholder="${T('বিস্তারিত (ঐচ্ছিক)', 'Details (optional)')}">${esc((x && x.d) || '')}</textarea>` : ''}
    <button type="button" class="cc-ib cc-x wb-x" data-tl="wbdel" aria-label="${T('সরান', 'Remove')}">×</button></div>`;
  const wbBox = (k, label, rows, withD) => `<div class="fld full"><label>${label}</label>
    <div class="wb" data-wb="${k}" data-d="${withD ? 1 : ''}">${(rows || []).map(x => wbRow(k, x, withD)).join('')}</div>
    <button type="button" class="btn btn-o btn-sm wb-add" data-tl="wbadd" data-k="${k}">${PX.ic('plus')} ${T('আরেকটি যোগ করুন', 'Add another')}</button></div>`;
  /* optional social links: the network's name, a label and an example. A link is kept only if it is on that network's own site (the server checks again). */
  const SOC = [['facebook', 'Facebook', 'https://facebook.com/your.name', /^(www\.|m\.|web\.)?(facebook\.com|fb\.com|fb\.me)$/i], ['linkedin', 'LinkedIn', 'https://linkedin.com/in/your-name', /^(www\.|[a-z]{2}\.)?linkedin\.com$/i],
    ['youtube', 'YouTube', 'https://youtube.com/@yourchannel', /^(www\.|m\.)?(youtube\.com|youtu\.be)$/i], ['tiktok', 'TikTok', 'https://tiktok.com/@yourname', /^(www\.|m\.|vm\.)?tiktok\.com$/i],
    ['instagram', 'Instagram', 'https://instagram.com/yourname', /^(www\.)?(instagram\.com|instagr\.am)$/i]];
  const socOk = (re, v) => { v = String(v || '').replace(/\s/g, ''); if (!v) return true; if (!/^https?:\/\//i.test(v)) { if (/^[a-z]+:/i.test(v)) return false; v = 'https://' + v; } try { const u = new URL(v); return re.test(u.hostname) && (u.pathname.length > 1 || !!u.search); } catch (e) { return false; } };
  const webForm = w => {
    w = w || {};
    const prev = w.video && window.CH && CH.ytId(w.video) ? `<div class="ytp" style="margin:.4rem 0">${CH.player(w.video, '', '')}</div>` : '';
    return UI.card(T('ওয়েব প্রোফাইল (ওয়েবসাইটে যা দেখায়)', 'Web profile (what the website shows)'),
      `<p class="soft">${T('এই অংশটুকু আপনি যেকোনো সময় বদলাতে পারবেন। সেভ করার সঙ্গে সঙ্গেই আপনার পাবলিক প্রোফাইলে দেখাবে।', 'You can change this whenever you like. It shows on your public profile as soon as you save.')}</p>
      <form data-tlweb="1" class="fgrid">${prev}`
      + UI.fi({ name: 'tagline', label: T('এক লাইনের পরিচয় (নামের নিচে দেখাবে)', 'One-line headline (shown under your name)'), val: w.tagline || '', ph: T('যেমন: ১০ বছরের অভিজ্ঞ গণিত মেন্টর', 'e.g. Maths mentor with 10 years of experience') })
      + UI.fi({ name: 'video', label: T('পরিচিতি ভিডিও (ইউটিউব লিংক)', 'Intro video (YouTube link)'), val: w.video || '', ph: 'https://youtu.be/…' })
      + UI.fi({ name: 'bio', label: T('পরিচিতি (বায়ো)', 'About you (bio)'), rows: 4, val: w.bio || '' })
      + WB.map(x => wbBox(x[0], x[1], w[x[0]], x[4])).join('')
      + `<div class="fld full"><label>${T('সোশ্যাল মিডিয়া লিংক (সব ঐচ্ছিক)', 'Social media links (all optional)')}</label><p class="soft" style="margin:.1rem 0 .5rem">${T('যেগুলোর লিংক দেবেন শুধু সেগুলোই আপনার পাবলিক প্রোফাইলের শেষে আইকন হিসেবে দেখাবে।', 'Only the networks you fill in appear, as icons, at the end of your public profile.')}</p><div class="soc-f">`
      + SOC.map(x => `<label class="soc-r"><span>${x[1]}</span><input type="url" inputmode="url" name="soc_${x[0]}" maxlength="300" value="${esc((w.social || {})[x[0]] || '')}" placeholder="${x[2]}" autocomplete="off"></label>`).join('') + '</div></div>'
      + WORDS.map(x => `<div class="fld full"><label for="pf-${x[0]}">${x[1]}</label><textarea id="pf-${x[0]}" name="${x[0]}" rows="3" placeholder="${esc(x[2])}">${esc((Array.isArray(w[x[0]]) ? w[x[0]] : []).join('\n'))}</textarea></div>`).join('')
      + `<div class="fld full"><small class="err" data-tlwebe role="alert">${esc(NOTE.web)}</small><p class="web-unsaved" data-tlwebu hidden>${T('আপনার লেখা এখনো সেভ হয়নি। নিচের “সংরক্ষণ করুন” চাপুন।', 'What you typed is not saved yet. Press Save below.')}</p><button class="btn btn-p btn-sm" type="submit">${T('সংরক্ষণ করুন', 'Save')}</button></div></form>`);
  };

  /* ---------- onboarding state, the "Mentor's Content" (private Drive links) tab and the Submit step ---------- */
  const OB = () => (S.data && S.data.onboard) || null;
  const obLocked = () => { const o = OB(); return !!(o && !o.ready); };   /* unknown (could not load) never locks the screen; the server is the real gate */
  const obRows = () => [
    ['video', T('ওয়েব প্রোফাইলে ইন্ট্রো ভিডিওর ইউটিউব লিংক', 'YouTube link of your intro video (Web profile)')],
    ['bio', T('পরিচিতি (বায়ো), অন্তত ১০ অক্ষর', 'About you (bio), at least 10 characters')],
    ['headline', T('এক লাইনের পরিচয়', 'One-line headline')],
    ['edu', T('অন্তত একটি শিক্ষাগত যোগ্যতা', 'At least one educational qualification')],
    ['drive', T('মেন্টর্স কন্টেন্টে ইন্ট্রো ভিডিওর গুগল ড্রাইভ লিংক', 'Google Drive link of your intro video (Mentor’s Content)')],
  ];
  /* where each item is filled in: the profile tab and the box to jump to */
  /* messages that must still be there after the page is drawn again (a save reloads the data first) */
  const NOTE = { web: '', ob: '' };
  const OB_AT = { video: ['web', '[name=video]'], bio: ['web', '[name=bio]'], headline: ['web', '[name=tagline]'], edu: ['web', '.wb[data-wb=edu] .wb-t, .wb[data-wb=edu]'], drive: ['content', '[name=intro]'] };
  const obMissing = o => obRows().filter(([k]) => !(o && o.checks && o.checks[k]));
  const obCard = () => {
    const o = OB(); if (!o) return '';
    const li = obRows().map(([k, t]) => { const done = !!(o.checks && o.checks[k]);
      return `<li class="obc-i ${done ? 'ok' : 'no'}" data-obk="${k}"><span aria-hidden="true">${done ? '✓' : '✕'}</span><span>${t}${done ? '' : ` <em class="obc-m">${T('বাকি আছে', 'Missing')}</em>`}</span>${done ? '' : `<button type="button" class="btn btn-o btn-sm obc-fix" data-tl="obfix" data-k="${k}">${T('এটি ঠিক করুন', 'Fix this')}</button>`}</li>`; }).join('');
    const status = o.ready ? UI.chip(T('প্রস্তুত', 'Ready'), 'ok') : o.submitted ? UI.chip(T('জমা দেওয়া আছে, তথ্য অসম্পূর্ণ', 'Submitted, details incomplete'), 'warn') : UI.chip(T('জমা দেওয়া হয়নি', 'Not submitted'), 'warn');
    return UI.card(T('কোর্স লঞ্চের জন্য প্রস্তুতি', 'Ready to launch courses') + ' ' + status,
      `<p class="soft">${T('সব ঘর পূরণ করে “জমা দিন” চাপলে নতুন কোর্স ও নতুন সেকশন যোগ করার অপশন খুলবে।', 'Complete every item and press Submit to unlock creating new courses and adding new sections.')}</p><ul class="obc">${li}</ul>`
      + `<small class="err" data-tlobe role="alert">${esc(NOTE.ob)}</small><p><button class="btn btn-p btn-sm" type="button" data-tl="onsubmit">${o.ready ? T('আবার জমা দিন', 'Submit again') : T('জমা দিন', 'Submit')}</button> <a class="btn btn-o btn-sm" href="#t-onboard">${T('অনবোর্ডিং গাইড', 'Onboarding guide')}</a></p>`);
  };
  const contentView = d => {
    const ct = d.content || { intro: '', courses: [] }, byC = {}; (ct.courses || []).forEach(x => { byC[x.cid] = x.url; });
    const live = (d.courses || []).filter(c => !c.parent), rq = (d.requests || []).filter(x => !x.data.liveId && x.data.status !== 'rejected');
    const rows = live.map(c => ({ id: c.id, t: L(c.title), live: true })).concat(rq.map(x => ({ id: x.id, t: x.data.title || x.id, live: false })));
    const fld = (name, label, hint, val) => `<div class="fld full"><label for="ct-${esc(name)}">${label}</label><input id="ct-${esc(name)}" name="${esc(name)}" type="url" inputmode="url" placeholder="https://drive.google.com/…" value="${esc(val || '')}" autocomplete="off"><small class="hint">${hint}</small></div>`;
    const body = `<p class="soft">${T('ভিডিওগুলো গুগল ড্রাইভে রেখে (Share → Anyone with the link) লিংক এখানে দিন। এই অংশ ওয়েবসাইটে কেউ দেখে না, শুধু Chaatro টিম দেখে। ইউটিউবের লিংক বসবে ওয়েব প্রোফাইল ও কোর্স ফর্মে।', 'Keep your videos on Google Drive (Share → Anyone with the link) and paste the links here. Nobody sees this on the website; only the Chaatro team does. YouTube links go in your Web profile and the course form.')}</p>
      <form data-tlct="1" class="fgrid">${fld('intro', T('আপনার ইন্ট্রো ভিডিও (ড্রাইভ লিংক) · বাধ্যতামূলক', 'Your intro video (Drive link) · required'), T('ভিডিও ১: আপনার নিজের পরিচিতি', 'Video 1: your own introduction'), ct.intro)}
      ${rows.length ? `<div class="fld full"><b>${T('কোর্স ইন্ট্রো ভিডিও (প্রতিটি কোর্সের ড্রাইভ লিংক)', 'Course intro videos (Drive link for each course)')}</b></div>` : ''}
      ${rows.map(r => fld('c_' + r.id, esc(r.t) + (r.live ? '' : ' · ' + T('খসড়া / জমা', 'draft / submitted')), T('ভিডিও ২: এই কোর্সের পরিচিতি', 'Video 2: introduction of this course'), byC[r.id])).join('')}
      <div class="fld full"><small class="err" data-tlcte role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('সংরক্ষণ করুন', 'Save')}</button></div></form>`;
    return UI.card(T('মেন্টর্স কন্টেন্ট', 'Mentor’s Content') + ' ' + UI.chip(T('শুধু অ্যাডমিন দেখে', 'Admin only'), ''), body);
  };

  const profileView = () => {
    const r = need(); if (r.html) return r.html;
    const p = r.d.profile || { video: '', bio: '' };
    const u = A.user || {};
    const prev = p.video && window.CH && CH.ytId(p.video) ? `<div class="ytp" style="margin:.4rem 0">${CH.player(p.video, '', '')}</div>` : '';
    const joined = u.joined ? fd(String(u.joined).slice(0, 10)) : '';
    /* show readable names, not the stored ids */
    const nameIn = (arr, id) => { try { const x = (arr || []).find(y => y.id === id); return x ? (bn() ? x.bn : x.en) : id; } catch (e) { return id; } };
    const VRS = { bangla: ['বাংলা ভার্সন', 'Bangla version'], english: ['ইংলিশ ভার্সন', 'English version'], em: ['ইংলিশ মিডিয়াম', 'English medium'], medium: ['ইংলিশ মিডিয়াম', 'English medium'] };
    const lst = (a, src) => (Array.isArray(a) && a.length ? esc(a.map(x => (src ? nameIn(src, x) : x)).join(', ')) : '');
    const vlist = a => (Array.isArray(a) && a.length ? esc(a.map(k => (VRS[k] ? T(VRS[k][0], VRS[k][1]) : k)).join(', ')) : '');

    const account = UI.card(T('আমার প্রোফাইল', 'My profile'),
      (PX.photoBlock ? PX.photoBlock() : '')
      + `<dl class="adm-kv">${kv(T('নাম', 'Name'), esc(u.name || ''))}`
      + kv(T('ইমেইল', 'Email'), esc(u.email || ''), T('(পরিবর্তন করা যায় না)', '(cannot be changed)'))
      + kv(T('মোবাইল নম্বর', 'Mobile number'), u.phone ? esc(u.phone) : `<b class="err">${T('দেওয়া হয়নি', 'Not provided')}</b>`)
      + kv(T('ভূমিকা', 'Role'), isPending() ? T('মেন্টর আবেদনকারী (অনুমোদনের অপেক্ষায়)', 'Mentor applicant (under approval)') : T('মেন্টর (অ্যাডমিন অনুমোদিত)', 'Mentor (admin approved)'))
      + (joined ? kv(T('যোগদান', 'Joined'), joined) : '')
      + `</dl>`
      + (u.phone ? `<p class="mute">${T('মূল মোবাইল নম্বরটি বদলানো যায় না। চাইলে নিচে সেকেন্ডারি কন্ট্যাক্ট যোগ বা পরিবর্তন করতে পারেন।', 'Your main mobile number cannot be changed. You can add or update a secondary contact below.')}</p>` : '')
      + (!profEdit
        ? `<dl class="adm-kv">${kv(T('সেকেন্ডারি কন্ট্যাক্ট — কন্ট্যাক্ট নেম', 'Secondary contact — contact name'), esc(u.guardianName || ''))}${kv(T('সেকেন্ডারি কন্ট্যাক্ট — কন্ট্যাক্ট নাম্বার', 'Secondary contact — contact number'), esc(u.guardianPhone || ''))}</dl><div class="fld"><button class="btn btn-p btn-sm" type="button" data-tlped="1">${T('সেকেন্ডারি কন্ট্যাক্ট এডিট করুন', 'Edit secondary contact')}</button></div>`
        : `<form data-tlsc="1" class="fgrid">`
          + UI.fi({ name: 'gname', label: T('সেকেন্ডারি কন্ট্যাক্ট — কন্ট্যাক্ট নেম', 'Secondary contact — contact name'), half: 1, val: u.guardianName || '' })
          + UI.fi({ name: 'gphone', label: T('সেকেন্ডারি কন্ট্যাক্ট — কন্ট্যাক্ট নাম্বার', 'Secondary contact — contact number'), half: 1, val: u.guardianPhone || '', ph: '01XXXXXXXXX' })
          + `<div class="fld full"><small class="err" data-tlsce role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('সেভ করুন', 'Save')}</button> <button class="btn btn-o btn-sm" type="button" data-tlped="0">${T('বাতিল', 'Cancel')}</button></div></form>`));

    const verified = UI.card(T('যাচাই করা তথ্য (অনুমোদিত আবেদন থেকে)', 'Verified details (from your approved application)'),
      `<dl class="adm-kv">${kv(T('প্রতিষ্ঠান', 'Institution'), esc(p.institution || ''))}`
      + kv(T('বিভাগ', 'Department'), esc(p.dept || ''))
      + kv(T('গ্র্যাজুয়েশনের বছর / পরিচয়', 'Graduation year / role'), esc([p.year, p.status].filter(Boolean).join(' · ')))
      + kv(T('জেলা', 'District'), esc(p.district || ''))
      + kv(T('ভার্সন', 'Version'), vlist(p.versions))
      + kv(T('বিষয়', 'Subjects'), lst(p.subjects, typeof SUBJECTS !== 'undefined' ? SUBJECTS : null) + (p.subjectsOther ? ' · ' + esc(p.subjectsOther) : ''))
      + kv(T('শ্রেণি / প্রোগ্রাম', 'Classes / programs'), lst(p.programs, typeof PROGRAMS !== 'undefined' ? PROGRAMS : null))
      + kv(T('অভিজ্ঞতা', 'Experience'), p.experience == null ? '' : n(p.experience) + ' ' + T('বছর', 'years'))
      + (p.ref ? kv(T('আবেদন নম্বর', 'Application ref'), esc(p.ref)) : '')
      + `</dl><p class="mute">${T('এই তথ্যগুলো দেখে অ্যাডমিন আপনার আবেদন অনুমোদন করেছে, তাই এখান থেকে বদলানো যায় না। পরিবর্তন দরকার হলে সাপোর্টে জানান।', 'The admin approved your application on these details, so they cannot be changed here. Contact Support if something needs to change.')}</p>`);

    if (isPending()) {
      const ap = r.d.application;
      const DOC0 = { cv: T('সিভি', 'CV'), idDoc: T('পরিচয়পত্র', 'ID document'), certs: T('সার্টিফিকেট', 'Certificate'), photo: T('ছবি', 'Photo') };
      const STAT = { student: T('শিক্ষার্থী', 'Student'), faculty: T('শিক্ষক/ফ্যাকাল্টি', 'Faculty'), grad: T('গ্র্যাজুয়েট', 'Graduate'), freelancer: T('ফ্রিল্যান্সার', 'Freelancer'), artist: T('আর্টিস্ট / ক্রিয়েটর', 'Artist / Creator'), musician: T('মিউজিশিয়ান', 'Musician'), entrepreneur: T('উদ্যোক্তা', 'Entrepreneur'), corporate: T('কর্পোরেট চাকরিজীবী', 'Corporate professional'), professional: T('পেশাজীবী', 'Professional'), other: T('অন্যান্য', 'Other') };
      const types = typeof CTYPES !== 'undefined' ? CTYPES : null;
      const change = `<div class="alert info"><div><p><b>${T('কোনো তথ্য বদলাতে হলে সাপোর্টে যোগাযোগ করুন।', 'Please contact Support for any change.')}</b> <a href="#t-support">${T('সাপোর্ট খুলুন', 'Open Support')}</a></p></div></div>`;
      const appCard = !ap
        ? UI.card(T('আমার আবেদন', 'My application'), UI.empty(T('আবেদনের তথ্য পাওয়া যায়নি।', 'No application details were found.')))
        : UI.card(T('আমার আবেদন (শুধু দেখার জন্য)', 'My application (read-only)'),
          `<dl class="adm-kv">${kv(T('আবেদন নম্বর', 'Application ref'), esc(ap.ref))}`
          + kv(T('অবস্থা', 'Status'), ap.review === 'rejected' ? UI.chip(T('অনুমোদিত হয়নি', 'Not approved'), 'bad') : UI.chip(T('অনুমোদনের অপেক্ষায়', 'Under approval'), 'warn'))
          + kv(T('জমার তারিখ', 'Submitted'), ap.at ? fd(String(ap.at).slice(0, 10)) : '')
          + kv(T('নাম', 'Name'), esc(ap.name)) + kv(T('মোবাইল', 'Mobile'), esc(ap.phone)) + kv(T('ইমেইল', 'Email'), esc(ap.email)) + kv(T('জেলা', 'District'), esc(ap.district))
          + kv(T('প্রতিষ্ঠান', 'Institution'), esc(ap.institution)) + kv(T('বিভাগ', 'Department'), esc(ap.dept))
          + kv(T('গ্র্যাজুয়েশনের বছর / পরিচয়', 'Graduation year / role'), esc([ap.year, STAT[ap.status] || ap.status].filter(Boolean).join(' · ')))
          + kv(T('ভার্সন', 'Version'), vlist(ap.versions))
          + kv(T('শ্রেণি / প্রোগ্রাম', 'Classes / programs'), lst(ap.programs, typeof PROGRAMS !== 'undefined' ? PROGRAMS : null))
          + kv(T('বিষয়', 'Subjects'), lst(ap.subjects, typeof SUBJECTS !== 'undefined' ? SUBJECTS : null) + (ap.subjectsOther ? ' · ' + esc(ap.subjectsOther) : ''))
          + kv(T('ক্লাসের ধরন', 'Class types'), lst(ap.formats, types))
          + kv(T('অভিজ্ঞতা', 'Experience'), ap.experience == null ? '' : n(ap.experience) + ' ' + T('বছর', 'years'))
          + kv(T('পরিচিতি (বায়ো)', 'About you (bio)'), ap.bio ? `<span style="white-space:pre-wrap">${esc(ap.bio)}</span>` : '')
          + `</dl><h4 class="sub">${T('জমা দেওয়া ডকুমেন্ট', 'Submitted documents')}</h4>`
          + ((ap.files || []).length ? `<dl class="adm-kv">${ap.files.map(f => kv(esc(DOC0[f.key] || f.key), esc(f.name || '') + ' ' + UI.chip(T('জমা হয়েছে', 'Submitted'), 'ok'))).join('')}</dl>` : `<p class="soft">${T('কোনো ডকুমেন্ট পাওয়া যায়নি।', 'No documents on file.')}</p>`)
          + change);
      return account + appCard + (PX.switchBlock ? PX.switchBlock() : '');
    }
    const DOCN = { cv: T('সিভি', 'CV'), idDoc: T('পরিচয়পত্র', 'ID document'), certs: T('সার্টিফিকেট', 'Certificate'), photo: T('ছবি', 'Photo') };
    const docs = UI.card(T('জমা দেওয়া ডকুমেন্ট', 'Submitted documents'), (p.files || []).length
      ? `<dl class="adm-kv">${p.files.map(f => kv(esc(DOCN[f.key] || f.key), esc(f.name || '') + ' ' + UI.chip(T('জমা হয়েছে', 'Submitted'), 'ok'))).join('')}</dl><p class="mute">${T('ডকুমেন্ট বদলাতে হলে সাপোর্টে জানান।', 'Contact Support to replace a document.')}</p>`
      : UI.empty(T('কোনো ডকুমেন্ট পাওয়া যায়নি।', 'No documents on file.')));
    /* two tabs: the facts the admin verified (read-only) and the profile the teacher writes themselves */
    const tk = 'tprof', tab = (PX.S.tab && PX.S.tab[tk]) || 'web';
    const tabs = UI.tabs(tk, [['web', T('ওয়েব প্রোফাইল', 'Web profile')], ['content', T('মেন্টর্স কন্টেন্ট', 'Mentor’s Content')], ['kyc', T('কেওয়াইসি ও তথ্য', 'KYC & information')]], tab);
    if (tab === 'content') return '<div class="tprof">' + tabs + contentView(r.d) + obCard() + (PX.switchBlock ? PX.switchBlock() : '') + '</div>';
    if (tab === 'web') return '<div class="tprof">' + tabs + webForm(Object.assign({ video: p.video, bio: p.bio }, r.d.web || {})) + obCard() + (PX.switchBlock ? PX.switchBlock() : '') + '</div>';
    const locked = `<div class="alert info"><div><p><b>${T('এই তথ্যগুলো এখান থেকে বদলানো যায় না।', 'These details cannot be changed here.')}</b> ${T('নাম, ইমেইল, মোবাইল নম্বর, পরিচয়পত্র ও ডকুমেন্ট যাচাই করে আপনার আবেদন অনুমোদন করা হয়েছে। কিছু বদলাতে হলে সাপোর্টে যোগাযোগ করুন।', 'Your name, e-mail, mobile number, ID and documents were checked when your application was approved. To change anything, please contact Support.')} <a href="#t-support">${T('সাপোর্ট', 'Support')}</a></p></div></div>`;
    return '<div class="tprof">' + tabs + account + locked + verified + docs + (PX.switchBlock ? PX.switchBlock() : '') + '</div>';
  };

  /* Refer & Earn card (shared by the teacher coupons tab and the student referral tab via PX.referCard) */
  PX.referCard = code => {
    const link = location.origin + '/?ref=' + encodeURIComponent(code || '');
    const share = T('ছাত্র.com-এ আমার রেফারেল কোড দিয়ে কোর্স কিনে ছাড় পাও! কোড: ', 'Use my ছাত্র.com referral code for a discount on your course! Code: ') + (code || '') + ' — ' + link;
    return UI.card(T('রেফার করে আয় করুন (Refer & Earn)', 'Refer & Earn'), !code
      ? `<p class="mute">${T('আপনার কোড তৈরি হচ্ছে… একটু পর আবার দেখুন।', 'Your code is being created… check again shortly.')}</p>`
      : `<p class="soft">${T('আপনার রেফারেল কোড বন্ধুদের শেয়ার করুন। কেউ এই কোড দিয়ে কোর্স কিনলে সে ছাড় পাবে, আর আপনি বোনাস পাবেন।', 'Share your referral code. When someone buys a course with it they get a discount, and you earn a bonus.')}</p>
        <div class="refbox"><input class="refcode" type="text" value="${esc(code)}" readonly data-rselect aria-label="${T('রেফারেল কোড', 'Referral code')}"><button type="button" class="btn btn-p btn-sm" data-rcopy="${esc(code)}">${T('কোড কপি', 'Copy code')}</button></div>
        <div class="refbox"><button type="button" class="btn btn-o btn-sm" data-rcopy="${esc(share)}">${T('শেয়ার মেসেজ কপি', 'Copy share message')}</button><button type="button" class="btn btn-o btn-sm" data-rcopy="${esc(link)}">${T('লিংক কপি', 'Copy link')}</button></div>
        <p class="mute sm refshare">${T('শেয়ার লিংক', 'Share link')}: <span class="reflink">${esc(link)}</span></p>`);
  };
  /* referral bonus a teacher has earned, and a cash-out request to their saved payout account */
  const refEarnCard = d => {
    const bal = Math.round(+d.refBalance || 0);
    const body = bal <= 0
      ? `<div class="refbox"><div class="wbal">${money(0)}</div></div><p class="soft">${T('কেউ আপনার রেফারেল কোড দিয়ে কোর্স কিনলে এখানে বোনাস জমবে, যা ব্যাংকে তুলতে পারবেন।', 'When someone buys a course with your referral code, a bonus collects here that you can withdraw to your bank.')}</p>`
      : d.payout
        ? `<div class="refbox"><div class="wbal">${money(bal)}</div></div><form data-tlrp="1" class="fgrid">${UI.fi({ name: 'amount', label: T('কত টাকা তুলবেন ৳', 'Withdraw amount ৳'), type: 'number', half: 1, min: 1, val: bal })}${UI.fi({ name: 'note', label: T('নোট (ঐচ্ছিক)', 'Note (optional)'), half: 1 })}<div class="fld"><small class="err" data-tlrpe role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('ব্যাংকে তুলুন', 'Withdraw to bank')}</button></div></form><p class="soft">${T('অ্যাডমিন অনুমোদন দিলে আপনার সেভ করা অ্যাকাউন্টে টাকা পাঠিয়ে রেফারেন্সসহ রেকর্ড করবে।', 'Once an admin approves, the money is sent to your saved account and recorded with a reference.')}</p>`
        : `<div class="refbox"><div class="wbal">${money(bal)}</div></div><p class="soft">${T('টাকা তুলতে আগে “আয়/পে-আউট” অংশে গিয়ে আপনার পে-আউট অ্যাকাউন্ট সেভ করুন।', 'To withdraw, first save your payout account in the Earnings/Payout section.')}</p>`;
    return UI.card(T('রেফারেল বোনাস (ক্যাশ-আউট)', 'Referral bonus (cash-out)'), body);
  };
  const couponsView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const cs = d.courses || [], coupons = d.coupons || [];
    const scopeOpts = [['t:' + A.user.id, T('আমার সব কোর্স', 'All my courses')]].concat(cs.map(c => [c.id, L(c.title)]));
    const scopeLabel = sc => sc === 't:' + A.user.id ? T('আমার সব কোর্স', 'All my courses') : (cs.find(c => c.id === sc) ? L(cs.find(c => c.id === sc).title) : esc(sc));
    const stChip = s => s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অনুমোদনের অপেক্ষায়', 'Pending'), 'warn');
    const form = cs.length
      ? UI.card(T('নতুন কুপন (অ্যাডমিন অনুমোদন সাপেক্ষে)', 'New coupon (needs admin approval)'),
        `<form data-tlc="1" class="fgrid">${UI.fi({ name: 'code', label: T('কোড', 'Code'), half: 1, ph: 'MYTEACH20' })}${UI.fi({ name: 'type', label: T('ধরন', 'Type'), half: 1, opts: [['pct', T('শতকরা %', 'Percent')], ['flat', T('ফিক্সড ৳', 'Fixed ৳')]] })}${UI.fi({ name: 'v', label: T('পরিমাণ', 'Value'), type: 'number', half: 1, min: 1 })}${UI.fi({ name: 'scope', label: T('কোন কোর্সে', 'Applies to'), half: 1, opts: scopeOpts })}${UI.fi({ name: 'limit', label: T('সর্বোচ্চ ব্যবহার', 'Max uses'), type: 'number', half: 1, val: 50, min: 1 })}${UI.fi({ name: 'expiry', label: T('মেয়াদ', 'Expiry'), type: 'date', half: 1 })}<div class="fld"><small class="err" data-tlce role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('কুপন তৈরি', 'Create coupon')}</button></div></form>`)
      : UI.card(T('নতুন কুপন', 'New coupon'), `<p class="mute">${T('কুপন বানাতে আগে আপনার অন্তত একটি অনুমোদিত লাইভ কোর্স থাকতে হবে।', 'You need at least one approved live course before you can make a coupon.')}</p>`);
    const list = coupons.length
      ? UI.tbl([T('কোড', 'Code'), T('ছাড়', 'Off'), T('কোর্স', 'Course'), T('ব্যবহার', 'Used'), T('মেয়াদ', 'Expiry'), T('অবস্থা', 'Status')], coupons.map(c => [`<b>${esc(c.code)}</b>`, c.type === 'pct' ? n(c.v) + '%' : '৳' + n(c.v), scopeLabel(c.scope), n(c.uses || 0) + '/' + n(c.limit), fd(c.expiry), stChip(c.status) + (c.status === 'rejected' && c.reason ? `<small class="soft"> ${esc(c.reason)}</small>` : '')]))
      : UI.empty(T('এখনো কোনো কুপন নেই।', 'No coupons yet.'));
    return PX.referCard(d.refcode) + refEarnCard(d) + form + UI.card(T('আমার কুপন', 'My coupons'), list) + `<p class="soft">${T('মেন্টরের কুপন অ্যাডমিন অনুমোদন দিলে তবেই চেকআউটে কাজ করবে। আপনি শুধু নিজের কোর্সেই কুপন দিতে পারবেন।', 'A mentor coupon works at checkout only after an admin approves it. You can only make a coupon for your own courses.')}</p>`;
  };

  /* Bangladesh scheduled commercial banks (state-owned, private conventional & Islami, specialised and foreign) */
  const BD_BANKS = ['Sonali Bank PLC', 'Janata Bank PLC', 'Agrani Bank PLC', 'Rupali Bank PLC', 'BASIC Bank PLC', 'Bangladesh Development Bank PLC (BDBL)', 'Bangladesh Krishi Bank', 'Rajshahi Krishi Unnayan Bank (RAKUB)', 'Probashi Kallyan Bank', 'AB Bank PLC', 'Bank Asia PLC', 'Bengal Commercial Bank PLC', 'BRAC Bank PLC', 'Citizens Bank PLC', 'The City Bank PLC', 'Community Bank Bangladesh PLC', 'Dhaka Bank PLC', 'Dutch-Bangla Bank PLC', 'Eastern Bank PLC', 'IFIC Bank PLC', 'Jamuna Bank PLC', 'Meghna Bank PLC', 'Mercantile Bank PLC', 'Midland Bank PLC', 'Modhumoti Bank PLC', 'Mutual Trust Bank PLC', 'National Bank PLC', 'NCC Bank PLC', 'NRB Bank PLC', 'NRB Commercial Bank PLC', 'One Bank PLC', 'Padma Bank PLC', 'Premier Bank PLC', 'Prime Bank PLC', 'Pubali Bank PLC', 'Shimanto Bank PLC', 'Southeast Bank PLC', 'Standard Bank PLC', 'Trust Bank PLC', 'United Commercial Bank PLC (UCB)', 'Uttara Bank PLC', 'Al-Arafah Islami Bank PLC', 'EXIM Bank PLC', 'First Security Islami Bank PLC', 'Global Islami Bank PLC', 'ICB Islamic Bank PLC', 'Islami Bank Bangladesh PLC', 'Shahjalal Islami Bank PLC', 'Social Islami Bank PLC', 'Union Bank PLC', 'Bank Alfalah', 'Citibank N.A.', 'Commercial Bank of Ceylon PLC', 'Habib Bank Ltd', 'HSBC', 'Standard Chartered Bank', 'State Bank of India', 'Woori Bank', 'Other'];
  /* bank/wallet field toggle on the payout-account form */
  PX.CHG.pamethod = el => { const f = el.form, bank = el.value === 'bank'; const b = f.querySelector('#pa-bank'), w = f.querySelector('#pa-wallet'); if (b) b.style.display = bank ? 'block' : 'none'; if (w) w.style.display = bank ? 'none' : 'block'; };

  /* Earnings / payout: save a payout account (bank or mobile wallet, kept in the database) and request payouts.
     The admin sees the saved account and the request, and approves it with a payment reference. */
  const payoutView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const p = d.payout || null, reqs = d.payoutReqs || [];
    const walName = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', upay: 'Upay', gpay: 'GPay' };
    const saved = p
      ? `<div class="alert ok" style="margin-bottom:1rem"><div><b>${T('সেভ করা পে-আউট অ্যাকাউন্ট', 'Saved payout account')}</b><p>${p.method === 'bank'
          ? esc([p.bankName, p.accName, p.accNo, p.branch, p.routing ? T('রাউটিং ', 'Routing ') + p.routing : ''].filter(Boolean).join(' · '))
          : esc((walName[p.walletType] || String(p.walletType || '').toUpperCase()) + ' · ' + p.walletNo)}</p></div></div>`
      : `<div class="alert warn" style="margin-bottom:1rem"><div><p>${T('পে-আউট পেতে হলে আগে আপনার অ্যাকাউন্ট তথ্য সেভ করুন।', 'Save your account details first to receive payouts.')}</p></div></div>`;
    const method = (p && p.method) || 'bank';
    const bankOpts = BD_BANKS.map(b => `<option value="${esc(b)}"${p && p.bankName === b ? ' selected' : ''}>${esc(b)}</option>`).join('');
    const walOpts = ['bkash', 'nagad', 'rocket', 'upay', 'gpay'].map(w => `<option value="${w}"${p && p.walletType === w ? ' selected' : ''}>${walName[w]}</option>`).join('');
    const accForm = UI.card(T('পে-আউট অ্যাকাউন্ট (ব্যাংক / মোবাইল ওয়ালেট)', 'Payout account (bank / mobile wallet)'),
      saved + `<form data-tlpa="1" class="fgrid">
        <div class="fld half"><label for="pf-method">${T('মাধ্যম', 'Method')}</label><select id="pf-method" name="method" data-pc="pamethod"><option value="bank"${method === 'bank' ? ' selected' : ''}>${T('ব্যাংক', 'Bank')}</option><option value="mobile"${method === 'mobile' ? ' selected' : ''}>${T('মোবাইল ওয়ালেট', 'Mobile wallet')}</option></select></div>
        <div class="fld half"></div>
        <div class="pa-grp" id="pa-bank" style="flex:1 1 100%;display:${method === 'bank' ? 'block' : 'none'}"><div class="fgrid">
          ${UI.fi({ name: 'accName', label: T('অ্যাকাউন্ট নাম', 'Account name'), half: 1, val: p ? p.accName : '' })}
          ${UI.fi({ name: 'accNo', label: T('অ্যাকাউন্ট নম্বর', 'Account number'), half: 1, val: p ? p.accNo : '' })}
          <div class="fld half"><label for="pf-bankName">${T('ব্যাংকের নাম', 'Bank name')}</label><select id="pf-bankName" name="bankName">${bankOpts}</select></div>
          ${UI.fi({ name: 'branch', label: T('ব্রাঞ্চ', 'Branch'), half: 1, val: p ? p.branch : '' })}
          ${UI.fi({ name: 'routing', label: T('রাউটিং নম্বর', 'Routing number'), half: 1, val: p ? p.routing : '' })}
        </div></div>
        <div class="pa-grp" id="pa-wallet" style="flex:1 1 100%;display:${method === 'mobile' ? 'block' : 'none'}"><div class="fgrid">
          <div class="fld half"><label for="pf-walletType">${T('ওয়ালেট', 'Wallet')}</label><select id="pf-walletType" name="walletType">${walOpts}</select></div>
          ${UI.fi({ name: 'walletNo', label: T('ওয়ালেট নম্বর (মোবাইল)', 'Wallet number (mobile)'), half: 1, val: p ? p.walletNo : '', ph: '01XXXXXXXXX' })}
        </div></div>
        <div class="fld"><small class="err" data-tlpae role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('অ্যাকাউন্ট সংরক্ষণ', 'Save account')}</button></div></form>`);
    /* the ceiling, worked out the same way the server does, so the figure on screen matches the rule */
    const canTake = Math.max(0, ((d.stats || {}).earned || 0) - ((d.stats || {}).paid || 0) - ((d.stats || {}).requested || 0));
    const reqForm = p
      ? UI.card(T('পে-আউট রিকোয়েস্ট পাঠান', 'Request a payout'),
          `<p class="soft">${T('এখন তুলতে পারবেন সর্বোচ্চ ', 'You can withdraw up to ')}<b>${mny(canTake)}</b>${T('। এর বেশি লিখলে রিকোয়েস্ট যাবে না।', '. A larger request will not be accepted.')}</p>`
          + `<form data-tlpr="1" class="fgrid">${UI.fi({ name: 'amount', label: T('পরিমাণ ৳', 'Amount ৳'), type: 'number', half: 1, min: 1, max: canTake || undefined })}${UI.fi({ name: 'note', label: T('নোট (ঐচ্ছিক)', 'Note (optional)'), half: 1 })}<div class="fld"><small class="err" data-tlpre role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('রিকোয়েস্ট পাঠান', 'Send request')}</button></div></form><p class="soft">${T('অ্যাডমিন অনুমোদন দিলে আপনার সেভ করা অ্যাকাউন্টে টাকা পাঠিয়ে রেফারেন্সসহ রেকর্ড করবে।', 'Once an admin approves, the money is sent to your saved account and recorded with a reference.')}</p>`)
      : '';
    const stChip = s => s === 'paid' ? UI.chip(T('পরিশোধিত', 'Paid'), 'ok') : s === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : s === 'rejected' ? UI.chip(T('বাতিল', 'Rejected'), 'bad') : UI.chip(T('অপেক্ষমাণ', 'Pending'), 'warn');
    const hist = reqs.length
      ? UI.tbl([T('তারিখ', 'Date'), T('পরিমাণ', 'Amount'), T('অবস্থা', 'Status'), T('রেফারেন্স', 'Reference'), T('নোট', 'Note')], reqs.map(x => [fd(x.date), '৳' + n(x.amount), stChip(x.status), esc(x.ref || '—'), esc(x.note || '')]))
      : UI.empty(T('এখনো কোনো রিকোয়েস্ট নেই।', 'No requests yet.'));
    /* paid payout records — the same ones the admin sees, whether they came from your request or were created by an admin */
    const paid = d.payouts || [];
    const paidHist = paid.length
      ? UI.tbl([T('তারিখ', 'Date'), T('পরিমাণ', 'Amount'), T('মেথড', 'Method'), T('রেফারেন্স', 'Reference'), T('নোট', 'Note'), T('অবস্থা', 'Status')], paid.map(x => [fd(x.date), '৳' + n(x.amount), esc(x.method || '—'), esc(x.ref || '—'), esc(x.note || ''), x.voided ? UI.chip(T('বাতিল', 'Cancelled'), 'bad') : UI.chip(T('পরিশোধিত', 'Paid'), 'ok')]))
      : UI.empty(T('এখনো কোনো পরিশোধ হয়নি।', 'No payouts yet.'));
    const st = d.stats || {};
    const fmtTxt = f => f === 'one' ? T('১-টু-১', '1-to-1') : T('গ্রুপ', 'Group');
    const planTxt = p => p === 'month' ? T('মাসিক কিস্তি', 'Monthly instalment') : T('একবারে পুরো', 'Paid in full');

    /* 1) the rate that applies to this teacher, and where it comes from */
    const rateCard = st.sharePct == null ? '' : UI.card(T('আপনার কমিশন হার', 'Your commission rate'),
      `<div class="kpis">
        ${UI.kpi(T('আপনি পান', 'You keep'), n(100 - st.sharePct) + '%', st.shareFrom === 'group' ? T('এখন পর্যন্ত গড়ে', 'on average so far') : st.shareFrom === 'teacher' ? T('আপনার জন্য নির্ধারিত', 'set for you') : T('সবার জন্য প্রযোজ্য হার', 'the standard rate'), 'ok')}
        ${UI.kpi(T('প্ল্যাটফর্ম পায়', 'The platform keeps'), n(st.sharePct) + '%', '', '')}
      </div>
      <p class="soft">${st.shareFrom === 'group' && st.term && st.term.text
        ? esc(st.term.text) + (st.term.from ? ' ' + T('চালু: ', 'In effect from ') + esc(st.term.from) + '.' : '')
        : st.shareFrom === 'teacher'
        ? T('এই হারটি অ্যাডমিন আপনার জন্য আলাদা করে ঠিক করে দিয়েছেন।', 'An admin has set this rate for you specifically.')
        : T('এটি সবার জন্য প্রযোজ্য হার। আপনার জন্য আলাদা হার ঠিক করা হলে এখানেই দেখতে পাবেন।', 'This is the standard rate. If a rate is set just for you, it appears here.')}</p>`);

    /* 2) the whole split, in one place, so it adds up on screen */
    const totals = st.earned == null ? '' : UI.card(T('মোট হিসাব', 'The totals'),
      `<dl class="sum">
        <div><dt>${T('মোট বিক্রি (স্টুডেন্টরা যা দিয়েছে)', 'Total sales (what students paid)')}</dt><dd>${mny(st.sales)}</dd></div>
        <div><dt>${T('প্ল্যাটফর্মের অংশ', "The platform's share")} (${n(st.sharePct)}%)</dt><dd>− ${mny(st.company)}</dd></div>
        <div class="tot"><dt>${T('আপনার মোট আয়', 'Your total earnings')} (${n(100 - st.sharePct)}%)</dt><dd>${mny(st.earned)}</dd></div>
        <div><dt>${T('ইতিমধ্যে পরিশোধিত', 'Already paid to you')}</dt><dd>− ${mny(st.paid || 0)}</dd></div>
        ${st.requested ? `<div><dt>${T('অপেক্ষমাণ রিকোয়েস্ট', 'Requests waiting')}</dt><dd>− ${mny(st.requested)}</dd></div>` : ''}
        <div class="tot"><dt>${T('এখন তুলতে পারবেন', 'You can withdraw now')}</dt><dd>${mny(Math.max(0, (st.earned || 0) - (st.paid || 0) - (st.requested || 0)))}</dd></div>
      </dl>
      <p class="soft">${T('এই শেষ সংখ্যার বেশি পে-আউট রিকোয়েস্ট করা যাবে না — সার্ভারেই আটকানো আছে।', 'A payout request cannot exceed that last figure; the server refuses anything higher.')}</p>`);

    /* 3) course by course */
    const pc = (st.perCourse || []).filter(x => x.sales > 0 || x.students > 0);
    const byCourse = UI.card(T('কোর্স অনুযায়ী আয়', 'Earnings by course'), pc.length
      ? UI.tbl([T('কোর্স', 'Course'), T('স্টুডেন্ট', 'Students'), T('বিক্রি', 'Sales'), T('প্ল্যাটফর্ম', 'Platform'), T('আপনার আয়', 'You earn')],
          pc.map(x => [`<b class="nm">${esc(L(x.title) || x.cid)}</b>${x.state === 'off' ? ' ' + UI.chip(T('বন্ধ', 'Off'), 'warn') : ''}`,
            n(x.students), mny(x.sales), x.company == null ? '—' : mny(x.company), x.earned == null ? '—' : `<b>${mny(x.earned)}</b>`]))
      : UI.empty(T('এখনো কোনো বিক্রি হয়নি।', 'No sales yet.')));

    /* 4) students who must pay to keep their classes — the teacher sees the names */
    const risk = st.atRisk || [];
    const late = risk.filter(x => x.locked);
    const riskCard = !risk.length ? '' : UI.card(
      late.length ? T('যাদের ক্লাস বন্ধ হয়ে আছে', 'Students whose classes are closed') : T('যাদের কিস্তির সময় হচ্ছে', 'Students with an instalment coming up'),
      `<p class="soft">${T('মাসিক কিস্তিতে পড়া শিক্ষার্থী। কিস্তি না দিলে ওই কোর্সের ক্লাস বন্ধ থাকে, কিস্তি দিলেই সাথে সাথে খুলে যায়। আপনি এখান থেকে কিছু বদলাতে পারবেন না — সময় বাড়ানো বা মাফ করা অ্যাডমিনের কাজ।', 'Students paying monthly. While an instalment is unpaid that course is closed to them, and it opens again the moment they pay. You cannot change anything here — extending or forgiving is an admin decision.')}</p>`
      + UI.tbl([T('শিক্ষার্থী', 'Student'), T('কোর্স', 'Course'), T('কিস্তি', 'Instalments'), T('পরের কিস্তি', 'Next due'), T('টাকা', 'Amount'), T('অবস্থা', 'State')],
          risk.map(x => [esc(x.name || '—'), esc(L(x.course) || x.cid), n(x.paid) + ' / ' + n(x.total),
            x.nextDue ? fd(x.nextDue) : '—', mny(x.amount),
            x.blocked ? UI.chip(T('হাতে বন্ধ', 'Closed by hand'), 'bad')
              : x.locked ? UI.chip(T('ক্লাস বন্ধ', 'Classes closed') + (x.daysLate ? ' · ' + n(x.daysLate) + T(' দিন', 'd') : ''), 'bad')
              : x.graceTo ? UI.chip(T(fd(x.graceTo) + ' পর্যন্ত সময়', 'Extended to ' + fd(x.graceTo)), 'warn')
              : UI.chip(T('চালু', 'Open'), 'ok')])));

    /* 5) every payment, so "who paid what, on what basis" is answerable */
    const pays = st.payments || [];
    const payCard = UI.card(T('স্টুডেন্টদের পেমেন্ট', 'Student payments'), pays.length
      ? `<p class="soft">${T('সর্বশেষ ' + n(pays.length) + 'টি পেমেন্ট। শিক্ষার্থীর শুধু প্রথম নাম দেখানো হয়।', 'The latest ' + pays.length + ' payments. Only a student\'s first name is shown.')}</p>`
        + UI.tbl([T('তারিখ', 'Date'), T('শিক্ষার্থী', 'Student'), T('কোর্স', 'Course'), T('কী ভিত্তিতে', 'Basis'), T('টাকা', 'Amount')],
            pays.map(x => [fd(x.at), esc(x.name || '—'), esc(L(x.course) || x.cid),
              fmtTxt(x.fmt) + ' · ' + planTxt(x.plan), mny(x.amount)]))
      : UI.empty(T('এখনো কোনো পেমেন্ট আসেনি।', 'No payments yet.')));

    /* one section at a time, each table under its own heading, so the page is short and nothing is buried */
    const tk = 'tearn', tab = (PX.S.tab && PX.S.tab[tk]) || 'overview';
    const tabs = UI.tabs(tk, [['overview', T('সারসংক্ষেপ', 'Overview')], ['courses', T('কোর্স অনুযায়ী আয়', 'Earnings by course')], ['students', T('স্টুডেন্ট ও কিস্তি', 'Students & instalments')], ['payout', T('পে-আউট নিন', 'Get paid')], ['history', T('রিকোয়েস্ট ও পরিশোধ', 'Requests & payouts')]], tab);
    const sec = (k, body) => '<div class="tearn" data-tearn="' + k + '">' + tabs + (body || UI.empty(T('এখানে এখনো কিছু নেই।', 'Nothing here yet.'))) + '</div>';
    if (tab === 'courses') return sec(tab, byCourse);
    if (tab === 'students') return sec(tab, riskCard + payCard);
    if (tab === 'payout') return sec(tab, accForm + reqForm);
    if (tab === 'history') return sec(tab, UI.card(T('আমার পে-আউট রিকোয়েস্ট', 'My payout requests'), hist) + UI.card(T('আমার পরিশোধিত পে-আউট', 'My payouts (paid)'), paidHist));
    return sec('overview', rateCard + totals);
  };

  /* Course notices: a teacher publishes a notice for one of their courses; enrolled students see it on the course page */
  const noticesView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const cs = d.courses || [], notices = d.notices || [];
    const cname = cid => { const c = cs.find(x => x.id === cid); return c ? L(c.title) : cid; };
    const form = cs.length
      ? UI.card(T('নতুন নোটিশ', 'New notice'), `<form data-tln="1" class="fgrid">${UI.fi({ name: 'cid', label: T('কোন কোর্সে', 'Which course'), opts: cs.map(c => [c.id, L(c.title)]) })}${UI.fi({ name: 'title', label: T('শিরোনাম', 'Title') })}${UI.fi({ name: 'body', label: T('বার্তা', 'Message'), rows: 4 })}<div class="fld full"><label>${T('ফাইল সংযুক্ত করুন (ঐচ্ছিক, সর্বোচ্চ ৫ MB)', 'Attach a file (optional, up to 5 MB)')}</label><input type="file" name="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt,.zip"></div><div class="fld"><small class="err" data-tlne role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('প্রকাশ করুন', 'Publish')}</button></div></form><p class="soft">${T('শুধু ওই কোর্সে এনরোল করা স্টুডেন্টরা নোটিশ ও তার ফাইল দেখবে — তাদের নোটিশ বোর্ডে এবং কোর্স পেজে।', 'Only students enrolled in that course see the notice and its file — on their notice board and on the course page.')}</p>`)
      : UI.card(T('নতুন নোটিশ', 'New notice'), `<p class="mute">${T('নোটিশ দিতে আগে আপনার অন্তত একটি লাইভ কোর্স থাকতে হবে।', 'You need at least one live course before you can post a notice.')}</p>`);
    const list = notices.length
      ? UI.tbl([T('তারিখ', 'Date'), T('কোর্স', 'Course'), T('শিরোনাম', 'Title'), T('বার্তা', 'Message'), ''], notices.map(x => [fd(x.date), esc(cname(x.cid)), `<b>${esc(x.title)}</b>` + (x.file && x.file.path && PX.room ? '<br>' + PX.room.fileLink(x.cid, x.file) : ''), esc((x.body || '').slice(0, 120)) + ((x.body || '').length > 120 ? '…' : ''), `<button class="btn btn-o btn-sm danger" type="button" data-tl="ndel" data-id="${esc(x.id)}">${T('মুছুন', 'Delete')}</button>`]))
      : UI.empty(T('এখনো কোনো নোটিশ নেই।', 'No notices yet.'));
    return form + UI.card(T('আমার নোটিশ', 'My notices'), list);
  };

  /* One of the teacher's own courses, opened from the Courses page: the course at the top, then its files (add a
     file with its own heading), its classes, its notices and its message group — everything for that one course
     in one place. The course's own details are still changed with Edit, which goes to admin approval. */
  const courseView = cid => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const back = `<a class="lnk back" href="#t-courses">${T('← আমার কোর্স', '← My courses')}</a>`;
    const c = (d.courses || []).find(x => x.id === cid);
    if (!c) return back + msg(T('কোর্স পাওয়া যায়নি', 'Course not found'), T('এটি আপনার কোনো লাইভ কোর্স নয়। হয়তো এখনো অনুমোদনের অপেক্ষায় আছে।', 'This is not one of your live courses. It may still be waiting for approval.'));
    const bnL = CH.lang() === 'bn', nameIn = (arr, id) => { const x = (arr || []).find(y => y.id === id); return x ? (bnL ? x.bn : x.en) : ''; };
    const MED = { bangla: ['বাংলা ভার্সন', 'Bangla version'], english: ['ইংলিশ ভার্সন', 'English version'], em: ['ইংলিশ মিডিয়াম', 'English medium'] };
    const subj = [(c.subject === 'other' && c.subjectOther) ? c.subjectOther : (typeof SUBJECTS !== 'undefined' ? nameIn(SUBJECTS, c.subject) : '')].concat(typeof SUBJECTS !== 'undefined' ? PX.moreSubs(c.subject, c.subjectsMore).map(x => nameIn(SUBJECTS, x)) : []).filter(Boolean).join(', ');
    const prog = (c.program === 'other' && c.programOther) ? c.programOther : (typeof PROGRAMS !== 'undefined' ? nameIn(PROGRAMS, c.program) : '');
    const tags = [typeof CTYPES !== 'undefined' && nameIn(CTYPES, (c.formats || [])[0]), c.kind === 'crash' && T('ক্র্যাশ কোর্স', 'Crash course'), c.medium && MED[c.medium] && T(MED[c.medium][0], MED[c.medium][1]), prog, subj].filter(Boolean).map(x => `<span class="tag">${esc(x)}</span>`).join('');
    const art = (typeof c.thumb === 'string' && /^(data:image\/|https:\/\/|\/api\/public\?thumb=)/.test(c.thumb)) ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : `<span class="myc-ph">${esc((subj || CH.L(c.title) || 'C').trim().charAt(0).toUpperCase())}</span>`;
    const when = PX.dayTimes(c) || [(c.days || []).map(x => L(DAYS[x])).join(', '), c.time ? (typeof c.time === 'object' ? L(c.time) : esc(c.time)) : ''].filter(Boolean).join(' · ');
    const rq0 = {}; (d.requests || []).forEach(x => { if (x.data && x.data.liveId) rq0[x.data.liveId] = x.id; });
    const head = `<div class="card myc-head"><div class="myc-hart">${art}</div><div class="myc-hb"><div class="tags">${tags}</div><h2>${L(c.title)}</h2>
      ${when ? `<p class="myc-w">${CH.ic('calendar')}<span>${T('ক্লাসের সময়', 'Class time')}: <b>${when}</b></span></p>` : ''}
      <p class="myc-w">${CH.ic('users')}<span>${n(c.enrolled || 0)} ${T('জন এনরোলড', 'enrolled')}${c.weeks ? ' · ' + n(c.weeks) + ' ' + T('সপ্তাহ', 'weeks') : ''}</span></p>
      <p class="myc-acts">${UI.stChip(c.state === 'off' ? 'off' : 'live')}${rq0[c.id] ? ` <a class="btn btn-o btn-sm" href="#t-edit-${esc(rq0[c.id])}">${PX.ic('edit')} ${T('কোর্স এডিট', 'Edit course')}</a>` : ''} <a class="btn btn-o btn-sm" href="#course-${esc(c.id)}">${T('সাইটে দেখুন', 'See on the site')}</a></p></div></div>`;
    const tk = 'tc' + cid, tab = (PX.S.tab && PX.S.tab[tk]) || 'files';
    const tabs = UI.tabs(tk, [['files', T('ফাইল', 'Files')], ['classes', T('ক্লাস', 'Classes')], ['notices', T('নোটিশ', 'Notices')], ['chat', T('মেসেজ', 'Messages')]], tab);
    let body;
    if (tab === 'files') body = PX.room ? (useSibs(), PX.room.filesCard(cid, true)) : UI.card(T('কোর্সের ফাইল', 'Course files'), UI.empty(T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')));
    else if (tab === 'chat') body = PX.room ? PX.room.chatCard(cid) : UI.card(T('মেসেজ', 'Messages'), UI.empty(T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')));
    else if (tab === 'notices') {
      const list = (d.notices || []).filter(x => x.cid === cid);
      body = UI.card(T('এই কোর্সের নোটিশ', "This course's notices"), list.length
        ? list.map(x => `<article class="post"><header><b>${esc(x.title)}</b></header><p style="white-space:pre-wrap">${esc(x.body)}</p>${x.file && x.file.path && PX.room ? PX.room.fileLink(cid, x.file) : ''}<small class="soft">${fd(x.date)}</small></article>`).join('')
        : UI.empty(T('এই কোর্সে এখনো কোনো নোটিশ নেই।', 'No notices for this course yet.')), `<a class="btn btn-o btn-sm" href="#t-notices">${T('নোটিশ দিন', 'Post a notice')}</a>`);
    } else {
      if (!SCH.loaded && !SCH.err && !SCH.loading) setTimeout(loadSessions, 0);
      const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
      if (SCH.err) body = msg(T('ক্লাস তালিকা লোড হয়নি', 'Could not load classes'), errMsg(SCH.err));
      else if (!SCH.loaded) body = LOADING();
      else {
        const rows = (SCH.rows || []).filter(x => x.course_id === cid).sort((a, b) => String(a.date).localeCompare(String(b.date)));
        body = UI.card(T('এই কোর্সের ক্লাস', "This course's classes"), rows.length
          ? UI.tbl([T('তারিখ', 'Date'), T('সময়', 'Time'), T('অবস্থা', 'Status'), T('যোগ দিয়েছে', 'Joined')], rows.map(x => [fd(x.date), esc(PX.t24to12(x.start_time) || x.start_time || '—'),
              x.status === 'cancelled' ? UI.chip(T('বাতিল', 'Cancelled'), 'bad') : x.date < today ? UI.chip(T('হয়ে গেছে', 'Done'), 'ok') : x.date === today ? UI.chip(T('আজ', 'Today'), 'warn') : UI.chip(T('আসন্ন', 'Upcoming'), 'info'),
              x.date <= today && x.status !== 'cancelled' ? n(((SCH.joined || {})[x.id] || []).length) : '—']))
          : UI.empty(T('এখনো কোনো ক্লাস নেই। কোর্সে শুরুর তারিখ, ক্লাসের দিন ও সময় দেওয়া থাকলে ক্লাসগুলো নিজে থেকেই তৈরি হয়।', 'No classes yet. Classes are created on their own once the course has a start date, class days and a time.')),
          `<a class="btn btn-o btn-sm" href="#t-schedule">${T('ক্লাস লিংক ও শিডিউল', 'Class link & schedule')}</a>`);
      }
    }
    return back + head + tabs + body;
  };

  /* Course files: the teacher uploads files for one of their courses; its enrolled students see them in the course's Files tab */
  const liveCs = d => (d.courses || []).filter(c => c && c.id);
  /* how many OTHER sections the course has (its first section and the added ones count alike): the file form offers to give a file to them too */
  const sibsOf = cid => { const r = need(); if (!r || !r.d) return 0; const cs = liveCs(r.d), c = cs.find(x => x.id === cid); if (!c) return 0; const root = c.parent || c.id; return cs.filter(x => x.id !== cid && (x.id === root || x.parent === root)).length; };
  const useSibs = () => { if (PX.room) PX.room.sibs = sibsOf; };
  const filesView = () => {
    const r = need(); if (r.html) return r.html; const cs = liveCs(r.d), title = T('কোর্সের ফাইল', 'Course files');
    if (!cs.length) return UI.card(title, `<p class="mute">${T('ফাইল দিতে আগে আপনার অন্তত একটি লাইভ কোর্স থাকতে হবে।', 'You need at least one live course before you can share files.')}</p>`);
    if (isPending() || !PX.room) return UI.card(title, UI.empty(T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')));
    const cur = cs.some(c => c.id === PX.S.tab.tfc) ? PX.S.tab.tfc : cs[0].id;
    return `<p class="soft">${T('কোর্স বেছে নিয়ে ফাইল আপলোড করুন। শুধু ওই কোর্সে এনরোল করা স্টুডেন্টরা ফাইলগুলো দেখতে ও ডাউনলোড করতে পারবে।', 'Pick a course and upload a file. Only students enrolled in that course can see and download it.')}</p>`
      + UI.tabs('tfc', cs.map(c => [c.id, L(c.title)]), cur) + (useSibs(), PX.room.filesCard(cur, true));
  };
  /* Messages: every course of this teacher with its message count; open one to read and write (files up to 5 MB) */
  const messagesView = () => {
    const r = need(); if (r.html) return r.html;
    if (isPending() || !PX.room) return UI.card(T('মেসেজ', 'Messages'), UI.empty(T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')));
    return PX.room.inbox(liveCs(r.d).map(c => ({ cid: c.id, title: CH.L(c.title) })));
  };

  /* Blog: a teacher writes a post; it is saved on the server and waits for the admin's approval, exactly like a student's.
     The editor and the list are the shared ones (js/portal-blog.js); only loading and saving go to the server here. */
  const BL = { loaded: false, loading: false, err: '' };
  const blogLive = () => !!(A.user && A.role === 'teacher' && (!A.letter || A.letter() === 't') && PX.S.role === 't');
  const blogLoad = async () => {
    if (BL.loading) return; BL.loading = true; BL.err = '';
    const r = await call('/api/me?view=blogs'); BL.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { const all = PX.DB.blogReq, keep = all.filter(x => x.by !== 't'); all.length = 0; (r.j.blogs || []).forEach(x => all.push(Object.assign({ note: '', blocks: [], cover: '' }, x, { by: 't' }))); keep.forEach(x => all.push(x)); BL.loaded = true; }
    else BL.err = r.status === 401 ? 'login' : 'load';
    if (/^#t-blog/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const blogView = () => {
    const title = T('ব্লগ', 'Blog');
    if (isPending()) return UI.card(title, `<p class="soft">${T('আপনার মেন্টর আবেদন অনুমোদিত হলে এখান থেকে ব্লগ লিখতে পারবেন।', 'Once your mentor application is approved you can write blog posts here.')}</p>`);
    if (!PX.sec.t.blog) return UI.card(title, UI.empty(T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')));
    if (!BL.loaded && !BL.err && !BL.loading) setTimeout(blogLoad, 0);
    if (BL.err) return msg(T('লোড করা যায়নি', 'Could not load'), errMsg(BL.err)) + `<p><button class="btn btn-o btn-sm" type="button" data-tl="blretry">${T('আবার চেষ্টা', 'Retry')}</button></p>`;
    if (!BL.loaded) return UI.card(title, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    return PX.sec.t.blog();
  };
  const blogDone = (r, okMsg, title) => {
    if (r.status === 200 && r.j && r.j.ok) { BL.loaded = false; if (PX.S.blog) PX.S.blog.mode = 'list'; if (okMsg) OK(okMsg, { title }); if (PX.refresh) PX.refresh(); return true; }
    const c = r.j && r.j.code; A.notify(c === 'PUBLISHED' ? T('প্রকাশিত লেখা আর বদলানো যায় না।', 'A published post can no longer be changed.') : c === 'BAD_DATA' ? T('লেখাটি সেভ করা যায়নি — শিরোনাম, টপিক ও লেখা দেখে নিন (ছবি খুব বড় হলে ছোট ছবি দিন)।', 'Could not save — check the title, topic and text (use a smaller picture if it is very large).') : T('করা যায়নি। আবার চেষ্টা করুন।', 'Could not do this. Please try again.'), true);
    return false;
  };
  const origBlogSave = PX.FORMS.blogsave;
  if (origBlogSave) PX.FORMS.blogsave = function (f, d) {
    if (!blogLive()) return origBlogSave.call(this, f, d);
    const er = f.querySelector('#bl-err');
    const blocks = Array.from(f.querySelectorAll('.bl-sec')).map(x => ({ h: x.querySelector('[data-k=h]').value.trim(), sub: x.querySelector('[data-k=sub]').value.trim(), p: x.querySelector('[data-k=p]').value.trim(), img: x.querySelector('.bl-img input[type=hidden]').value })).filter(b => b.h || b.sub || b.p || b.img);
    if (!(d.title || '').trim() || !(d.topic || '').trim()) { er.textContent = T('শিরোনাম ও টপিক লিখুন', 'Enter a title and a topic'); return; }
    if (!blocks.some(b => b.p)) { er.textContent = T('অন্তত একটি সেকশনে লেখা দিন', 'Add text to at least one section'); return; }
    const btn = f.querySelector('button[name=go]'); if (btn) btn.disabled = true;
    call('/api/me', { op: 'blog', data: { id: d.id || '', title: d.title.trim(), topic: d.topic.trim(), cat: d.cat, cover: (f.querySelector('input[name=cover]') || {}).value || '', blocks } }).then(r => { if (btn) btn.disabled = false; blogDone(r, T('আপনার লেখাটি অ্যাডমিনের কাছে পাঠানো হয়েছে। অনুমোদন হলে সাইটের ব্লগে প্রকাশ হবে।', 'Your post has been sent to the admin. Once approved it appears on the site blog.'), T('লেখা জমা হয়েছে', 'Post submitted')); });
  };
  ['blgwd', 'blgrm'].forEach(k => { const o = PX.ACT[k]; if (!o) return; PX.ACT[k] = function (a) {
    if (!blogLive()) return o.call(this, a);
    call('/api/me', { op: k === 'blgwd' ? 'blogwd' : 'blogdel', id: a.dataset.id }).then(r => { if (blogDone(r)) A.notify(k === 'blgwd' ? T('রিকোয়েস্ট প্রত্যাহার হয়েছে', 'Request withdrawn') : T('মুছে ফেলা হয়েছে', 'Deleted'), false); });
  }; });

  /* Support: a teacher opens a two-way ticket; admins reply and set status, and the teacher sees it here */
  const supportView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const tickets = d.tickets || [];
    const stC = s => s === 'closed' ? UI.chip(T('সমাধান', 'Closed'), 'ok') : s === 'progress' ? UI.chip(T('চলমান', 'In progress'), 'info') : UI.chip(T('খোলা', 'Open'), 'warn');
    const form = UI.card(T('নতুন সাপোর্ট টিকিট', 'New support ticket'), `<form data-tlt="1" class="fgrid">${UI.fi({ name: 'cat', label: T('বিভাগ', 'Category'), half: 1, opts: [['Payment', T('পেমেন্ট', 'Payment')], ['Class', T('ক্লাস', 'Class')], ['Technical', T('টেকনিক্যাল', 'Technical')], ['Other', T('অন্যান্য', 'Other')]] })}${UI.fi({ name: 'subject', label: T('বিষয়', 'Subject'), half: 1 })}${UI.fi({ name: 'msg', label: T('বিস্তারিত', 'Details'), rows: 4 })}<div class="fld"><small class="err" data-tlte role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('টিকিট খুলুন', 'Open ticket')}</button></div></form><p class="soft">${T('জরুরি হলে ইমেইল করুন:', 'For anything urgent, email:')} <b>hello@chaatro.com</b></p>`);
    const list = tickets.length
      ? tickets.map(t => `<div class="tk"><header class="tk-h"><b>${esc(t.subject)}</b> ${stC(t.status)}<small>${esc(t.cat)} · ${fd(t.date)}</small></header><div class="tk-msgs">${(t.msgs || []).map(m => `<div class="tk-msg ${m.from === 'u' ? 'me' : 'ad'}"><small>${m.from === 'u' ? T('আপনি', 'You') : T('সাপোর্ট', 'Support')} · ${esc(m.at || '')}</small><p>${esc(m.text)}</p></div>`).join('')}</div>${t.status === 'closed' ? `<p class="soft tk-closed">${T('এই টিকিট সমাধান হয়েছে।', 'This ticket is closed.')}</p>` : `<form class="tk-reply" data-tltr="1" data-id="${esc(t.id)}"><input name="text" placeholder="${T('উত্তর লিখুন…', 'Reply…')}" autocomplete="off"><button class="btn btn-o btn-sm" type="submit">${T('পাঠান', 'Send')}</button></form>`}</div>`).join('')
      : UI.empty(T('এখনো কোনো টিকিট নেই।', 'No tickets yet.'));
    return form + UI.card(T('আমার টিকিট', 'My tickets'), list);
  };

  /* Class schedule: a teacher adds/cancels the live classes of their own courses, with a join link (manual for now;
     Zoom auto-links come in the next step). Only enrolled students see the link, at class time. */
  const scheduleView = () => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const cs = d.courses || [];
    if (!cs.length) return UI.card(T('ক্লাস শিডিউল', 'Class schedule'), UI.empty(T('ক্লাস যোগ করতে আগে অন্তত একটি অনুমোদিত লাইভ কোর্স থাকতে হবে।', 'You need at least one approved live course before adding classes.')));
    if (!SCH.loaded && !SCH.err && !SCH.loading) setTimeout(loadSessions, 0);
    const cname = cid => { const c = cs.find(x => x.id === cid); return c ? L(c.title) : esc(cid); };
    const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    let listCard;
    if (SCH.err) listCard = msg(T('ক্লাস তালিকা লোড হয়নি', 'Could not load classes'), errMsg(SCH.err), SCH.err === 'load');
    else if (!SCH.loaded) listCard = LOADING();
    else {
      const chip = s => s.status === 'cancelled' ? UI.chip(T('বাতিল', 'Cancelled'), 'bad')
        : s.date < today ? UI.chip(T('হয়ে গেছে', 'Done'), 'ok')
        : s.date === today ? UI.chip(T('আজ', 'Today'), 'warn') : UI.chip(T('আসন্ন', 'Upcoming'), 'info');
      const all = SCH.rows.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.start_time || '').localeCompare(String(b.start_time || '')));
      const trow = s => [
            esc(cname(s.course_id)) + (s.makeup ? ' ' + UI.chip(T('মেকআপ', 'Make-up'), 'mk') : '') + (s.title ? `<small class="soft"> ${esc(s.title)}</small>` : '') + (s.date <= today && s.status !== 'cancelled' && SCH.joined ? `<br><small class="soft">${T('যোগ দিয়েছে', 'Joined')}: ${n(((SCH.joined || {})[s.id] || []).length)}</small>` : ''),
            fd(s.date), esc(PX.t24to12(s.start_time) || s.start_time || '—'),
            s.join_url ? `<a href="${esc(s.join_url)}" target="_blank" rel="noopener">${T('লিংক', 'Link')}</a>` : (s.join_source === 'zoom' ? 'Zoom' : '—'),
            chip(s),
            s.status === 'cancelled' ? '' : `<button class="btn btn-o btn-sm danger" type="button" data-tl="schcancel" data-id="${esc(s.id)}">${T('বাতিল', 'Cancel')}</button>`,
          ];
      const HEAD = [T('কোর্স', 'Course'), T('তারিখ', 'Date'), T('সময়', 'Time'), T('লিংক', 'Link'), T('অবস্থা', 'Status'), ''];
      /* 1) the coming week */
      const wkEnd = new Date(Date.parse(today + 'T00:00:00Z') + 7 * 86400000).toISOString().slice(0, 10);
      const week = all.filter(x => x.date >= today && x.date <= wkEnd);
      const weekCard = UI.card(T('আগামী ৭ দিনের ক্লাস', 'Classes in the next 7 days'), week.length ? UI.tbl(HEAD, week.map(trow))
        : UI.empty(all.length ? T('আগামী ৭ দিনে কোনো ক্লাস নেই।', 'No classes in the next 7 days.') : T('এখনো কোনো ক্লাস নেই। কোর্সে শুরুর তারিখ, ক্লাসের দিন ও সময় দেওয়া থাকলে ক্লাসগুলো নিজে থেকেই তৈরি হয়।', 'No classes yet. Classes are created on their own once the course has a start date, class days and a time.')));
      /* 2) the month calendar: click a day to see that day's classes */
      if (!SCH.calInit) { SCH.calInit = true; PX.S.cal = { y: +today.slice(0, 4), mo: +today.slice(5, 7) - 1 }; }
      const cal = PX.S.cal, sel = SCH.day || today, byDay = {}; all.forEach(x => { (byDay[x.date] = byDay[x.date] || []).push(x); });
      const first = new Date(Date.UTC(cal.y, cal.mo, 1)), lead = (first.getUTCDay() + 1) % 7, dim = new Date(Date.UTC(cal.y, cal.mo + 1, 0)).getUTCDate(), cells = [];
      for (let k = 0; k < lead; k++) cells.push('<div class="cal-c off"></div>');
      for (let dd = 1; dd <= dim; dd++) {
        const key = cal.y + '-' + String(cal.mo + 1).padStart(2, '0') + '-' + String(dd).padStart(2, '0'), ds = byDay[key] || [];
        const hol = (window.CHHOL || []).find(h => h && h.date === key);
        cells.push(`<button type="button" class="cal-c cal-b ${key === today ? 'today' : ''}${key === sel ? ' sel' : ''}${hol ? ' holiday' : ''}" data-tl="schday" data-d="${key}"${hol ? ` title="${T('ছুটি', 'Holiday')}: ${esc(hol.name)}"` : ''}><span class="cal-d">${n(dd)}</span>${hol ? `<span class="cal-e holiday">${T('ছুটি', 'Holiday')}</span><span class="cal-e holiday hol-n" title="${esc(hol.name)}">${esc(hol.name)}</span>` : ''}${ds.slice(0, 3).map(x => `<span class="cal-e ${x.makeup && x.status !== 'cancelled' ? 'mk ' : ''}${x.status === 'cancelled' ? 'cancelled' : x.date < today ? 'done' : 'upcoming'}">${x.makeup ? T('মেকআপ · ', 'Makeup · ') : ''}${x.start_time ? esc(PX.t24to12(x.start_time) || x.start_time) + ' ' : ''}${esc(cname(x.course_id))}</span>`).join('')}${ds.length > 3 ? `<span class="cal-e">+${n(ds.length - 3)}</span>` : ''}</button>`);
      }
      const MON = [['জানুয়ারি', 'January'], ['ফেব্রুয়ারি', 'February'], ['মার্চ', 'March'], ['এপ্রিল', 'April'], ['মে', 'May'], ['জুন', 'June'], ['জুলাই', 'July'], ['আগস্ট', 'August'], ['সেপ্টেম্বর', 'September'], ['অক্টোবর', 'October'], ['নভেম্বর', 'November'], ['ডিসেম্বর', 'December']];
      const grid = `<div class="cal"><div class="cal-h"><button class="btn btn-o btn-sm" data-pa="calp" aria-label="prev">${CH.ic('left')}</button><b>${T(MON[cal.mo][0], MON[cal.mo][1])} ${n(cal.y)}</b><button class="btn btn-o btn-sm" data-pa="caln" aria-label="next">${CH.ic('right')}</button></div>
        <div class="cal-g">${[0, 1, 2, 3, 4, 5, 6].map(k => `<div class="cal-w">${UI.dayName ? UI.dayName(k) : ''}</div>`).join('')}${cells.join('')}</div></div>`;
      const dayRows = byDay[sel] || [];
      listCard = weekCard
        + UI.card(T('ক্লাস ক্যালেন্ডার', 'Class calendar'), grid + `<p class="soft">${T('যেকোনো দিনে ক্লিক করলে সেদিনের ক্লাস নিচে দেখাবে।', 'Click any day to see that day\'s classes below.')}</p>`)
        + UI.card(fd(sel) + (sel === today ? ' · ' + T('আজ', 'Today') : ''), dayRows.length ? UI.tbl(HEAD, dayRows.map(trow))
          + (sel <= today ? dayRows.filter(x => x.status !== 'cancelled').map(x => { const who = (SCH.joined || {})[x.id] || []; return `<p class="soft"><b>${esc(cname(x.course_id))} — ${T('উপস্থিতি', 'Attendance')} (${n(who.length)}):</b> ${who.length ? who.map(esc).join(', ') : T('এখনো কোনো ডেটা নেই।', 'There is no data yet.')}</p>`; }).join('') : '')
          : UI.empty(T('এই দিনে কোনো ক্লাস নেই।', 'No class on this day.')));
    }
    /* How students join is set under "Set class link"; extra classes under "Create makeup class" (the classes themselves come from the course) */
    const hint = UI.card(T('ক্লাস লিংক ও মেকআপ ক্লাস', 'Class link & make-up classes'), `<p class="soft">${T('ক্লাসগুলো কোর্সের শুরুর তারিখ, দিন ও সময় থেকে নিজে থেকেই তৈরি হয়। ক্লাসে ঢোকার লিংক / Zoom ঠিক করুন “সেট ক্লাস লিংক” থেকে, আর বাড়তি ক্লাস দিতে “মেকআপ ক্লাস” ব্যবহার করুন।', 'Classes are created automatically from the course start date, days and time. Set how students join under “Set class link”, and use “Make-up class” for extra classes.')}</p><p><a class="btn btn-p btn-sm" href="#t-classlink">${T('সেট ক্লাস লিংক', 'Set class link')}</a> <a class="btn btn-o btn-sm" href="#t-makeup">${T('মেকআপ ক্লাস', 'Make-up class')}</a></p>`);
    return hint + listCard;
  };
  /* "Set class link" and "Make-up class": the shared screens (js/portal-classlink.js), fed with this teacher's own live courses */
  const clView = sec => {
    const r = need(); if (r.html) return r.html; const d = r.d;
    const cs = (d.courses || []).filter(c => c.state !== 'off');
    if (!cs.length) return UI.card(sec === 'makeup' ? T('মেকআপ ক্লাস', 'Make-up class') : T('সেট ক্লাস লিংক', 'Set class link'), UI.empty(T('আগে অন্তত একটি অনুমোদিত লাইভ কোর্স থাকতে হবে।', 'You need at least one approved live course first.')));
    const ctx = { admin: false, courses: cs, when: c => PX.dayTimes(c) || [(c.days || []).map(x => L(DAYS[x])).join(', '), c.time ? (typeof c.time === 'object' ? L(c.time) : c.time) : '', c.start ? T('শুরু ', 'starts ') + c.start : ''].filter(Boolean).join(' · ') };
    return sec === 'makeup' ? PX.classLink.makeupView(ctx) : PX.classLink.linkView(ctx);
  };

  /* Students / Reviews / Policies: read-only lists from the teacher-scoped sessions endpoint */
  const XV = { students: { d: null, loading: false, err: '' }, reviews: { d: null, loading: false, err: '' }, policies: { d: null, loading: false, err: '' } };
  const xLoad = async k => {
    const x = XV[k]; if (x.loading) return; x.loading = true; x.err = '';
    const r = await api('/api/admin/sessions?view=' + k);
    x.loading = false;
    if (r.status === 200 && r.j && r.j.ok) x.d = k === 'policies' ? (r.j.policies || []) : (r.j.rows || []); else x.err = r.status === 401 ? 'login' : r.status === 403 ? 'forbidden' : 'load';
    if (new RegExp('^#t-' + k).test(location.hash) && PX.refresh) PX.refresh();
  };
  const xNeed = (k, title) => { const x = XV[k]; if (!x.d && !x.err && !x.loading) setTimeout(() => xLoad(k), 0); if (x.err) return `<div class="card adm-msg"><h3>${esc(title)}</h3><p>${esc(errMsg(x.err))}</p><p><button class="btn btn-o" type="button" data-tl="xretry" data-k="${k}">${T('আবার চেষ্টা করুন', 'Try again')}</button></p></div>`; if (!x.d) return LOADING(); return null; };
  const courseName = cid => { const c = ((S.data && S.data.courses) || []).find(x => x.id === cid); return c ? L(c.title) : esc(cid); };
  /* students: filter by course, then by section (the course itself is Section 1) */
  const SF = { course: '', sec: '' };
  const studentsView = () => {
    const r = need(); if (r.html) return r.html;
    const w = xNeed('students', T('স্টুডেন্ট', 'Students')); if (w) return w;
    const all = XV.students.d, cs = (S.data && S.data.courses) || [];
    const info = id => { const c = cs.find(x => x.id === id) || {}; return { root: c.parent || id, no: c.parent ? (c.secNo || 2) : 1 }; };
    const roots = cs.filter(c => !c.parent);
    const secs = SF.course ? [{ id: SF.course, no: 1 }].concat(cs.filter(c => c.parent === SF.course).map(c => ({ id: c.id, no: c.secNo || 2 }))).sort((a, b) => a.no - b.no) : [];
    const rows = all.filter(x => { const i = info(x.course_id); return (!SF.course || i.root === SF.course) && (!SF.sec || x.course_id === SF.sec); });
    const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${l}</option>`;
    const filt = `<div class="tfl"><label>${T('কোর্স', 'Course')}<select data-tfl="course">${opt('', T('সব কোর্স', 'All courses'), SF.course)}${roots.map(c => opt(c.id, L(c.title), SF.course)).join('')}</select></label>`
      + `<label>${T('সেকশন', 'Section')}<select data-tfl="sec"${SF.course ? '' : ' disabled'}>${opt('', T('সব সেকশন', 'All sections'), SF.sec)}${secs.map(x => opt(x.id, T('সেকশন', 'Section') + ' ' + n(x.no), SF.sec)).join('')}</select></label></div>`;
    const body = rows.length
      ? UI.tbl([T('স্টুডেন্ট', 'Student'), T('কোর্স', 'Course'), T('সেকশন', 'Section'), T('এনরোলের তারিখ', 'Enrolled on')], rows.map(x => [`<b>${esc(x.name || '—')}</b>`, courseName(info(x.course_id).root), T('সেকশন', 'Section') + ' ' + n(info(x.course_id).no), fd(String(x.at || '').slice(0, 10))]))
      : UI.empty(all.length ? T('এই ফিল্টারে কোনো স্টুডেন্ট নেই।', 'No students match this filter.') : T('এখনো কেউ আপনার কোর্সে এনরোল করেনি।', 'No one has enrolled in your courses yet.'));
    return UI.card(T('আমার কোর্সের স্টুডেন্ট', 'Students in my courses') + (rows.length ? ' (' + n(rows.length) + ')' : ''), filt + body) + `<p class="soft">${T('গোপনীয়তার জন্য এখানে শুধু নাম দেখানো হয়; ফোন বা ইমেইল নয়।', 'For privacy only the name is shown here, not the phone or e-mail.')}</p>`;
  };
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.matches || !t.matches('select[data-tfl]')) return;
    if (t.dataset.tfl === 'course') { SF.course = t.value; SF.sec = ''; } else SF.sec = t.value;
    if (PX.refresh) PX.refresh();
  });
  const reviewsView = () => {
    const r = need(); if (r.html) return r.html;
    const w = xNeed('reviews', T('রিভিউ', 'Reviews')); if (w) return w;
    const rows = XV.reviews.d, avg = rows.length ? Math.round(rows.reduce((a, x) => a + (+x.rating || 0), 0) / rows.length * 10) / 10 : 0;
    const stars = k => '★'.repeat(Math.max(0, Math.min(5, +k || 0))) + '☆'.repeat(5 - Math.max(0, Math.min(5, +k || 0)));
    const head = rows.length ? `<div class="kpis">${UI.kpi(T('গড় রেটিং', 'Average rating'), n(avg) + ' / ' + n(5))}${UI.kpi(T('মোট রিভিউ', 'Total reviews'), n(rows.length))}</div>` : '';
    const body = rows.length
      ? UI.tbl([T('ক্লাস', 'Class'), T('রেটিং', 'Rating'), T('মন্তব্য', 'Comment'), T('তারিখ', 'Date')], rows.map(x => [courseName(x.course_id) + `<small class="soft"> ${fd(x.date)}${x.title ? ' · ' + esc(x.title) : ''}</small>`, `<span title="${n(x.rating)}">${stars(x.rating)}</span>`, esc(x.text || '—'), fd(String(x.at || '').slice(0, 10))]))
      : UI.empty(T('এখনো কোনো ক্লাস-রিভিউ আসেনি। প্রতিটি ক্লাসের পর স্টুডেন্টরা রিভিউ দেয়।', 'No class reviews yet. Students review each class after it ends.'));
    return head + UI.card(T('ক্লাস রিভিউ', 'Class reviews'), body) + `<p class="soft">${T('রিভিউতে স্টুডেন্টের নাম দেখানো হয় না।', 'Reviews are shown without the student name.')}</p>`;
  };
  const policiesView = () => {
    const w = xNeed('policies', T('পলিসি', 'Policies')); if (w) return w;
    const rows = XV.policies.d;
    return UI.card(T('পলিসি ও নীতিমালা', 'Policies'), rows.length
      ? rows.map(p => `<details class="pol"><summary>${esc(p.title)}</summary><p style="white-space:pre-wrap">${esc(p.body)}</p>${p.date ? `<small>${T('সর্বশেষ হালনাগাদ', 'Updated')}: ${fd(p.date)}</small>` : ''}</details>`).join('')
      : UI.empty(T('এখনো কোনো পলিসি প্রকাশ করা হয়নি।', 'No policies have been published yet.')));
  };


  /* ---------- Mentor onboarding guide (English + Bangla): shown to verified teachers, reachable from the menu and the dashboard corner ---------- */
  const ONB_ART = {"1": ["#F1EAFF", "<svg width=\"170\" height=\"112\" viewBox=\"0 0 170 112\" aria-hidden=\"true\"><circle cx=\"30\" cy=\"22\" r=\"6\" fill=\"#FFC857\"/><circle cx=\"150\" cy=\"96\" r=\"5\" fill=\"#FF8FB1\"/><rect x=\"26\" y=\"26\" width=\"112\" height=\"64\" rx=\"10\" fill=\"#2A2347\"/><rect x=\"32\" y=\"32\" width=\"100\" height=\"52\" rx=\"6\" fill=\"#6C3FD9\"/><circle cx=\"82\" cy=\"58\" r=\"15\" fill=\"#fff\"/><path d=\"M77 50l14 8-14 8z\" fill=\"#6C3FD9\"/><circle cx=\"144\" cy=\"58\" r=\"3.5\" fill=\"#fff\"/><rect x=\"40\" y=\"94\" width=\"84\" height=\"6\" rx=\"3\" fill=\"#CDBDF5\"/><circle cx=\"148\" cy=\"30\" r=\"14\" fill=\"#FFC857\"/><circle cx=\"148\" cy=\"26\" r=\"5\" fill=\"#2A2347\"/><path d=\"M138 42c2-8 18-8 20 0z\" fill=\"#2A2347\"/></svg>"], "2": ["#E7F4FF", "<svg width=\"170\" height=\"112\" viewBox=\"0 0 170 112\" aria-hidden=\"true\"><circle cx=\"146\" cy=\"20\" r=\"5\" fill=\"#FFC857\"/><path d=\"M58 70a20 20 0 0 1 2-40 26 26 0 0 1 50 6 17 17 0 0 1-2 34z\" fill=\"#fff\" stroke=\"#3B82C4\" stroke-width=\"3\"/><path d=\"M84 62V44m-8 8l8-8 8 8\" fill=\"none\" stroke=\"#3B82C4\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><rect x=\"18\" y=\"74\" width=\"46\" height=\"30\" rx=\"8\" fill=\"#E5484D\"/><path d=\"M36 82l12 7-12 7z\" fill=\"#fff\"/><path d=\"M104 80h20l5 5h22a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6h-47a6 6 0 0 1-6-6V86a6 6 0 0 1 6-6z\" fill=\"#FFC857\"/></svg>"], "3": ["#FFF3E2", "<svg width=\"170\" height=\"112\" viewBox=\"0 0 170 112\" aria-hidden=\"true\"><circle cx=\"24\" cy=\"92\" r=\"6\" fill=\"#6C3FD9\"/><rect x=\"24\" y=\"14\" width=\"112\" height=\"82\" rx=\"12\" fill=\"#fff\" stroke=\"#F1A64A\" stroke-width=\"3\"/><circle cx=\"56\" cy=\"46\" r=\"14\" fill=\"#6C3FD9\"/><circle cx=\"56\" cy=\"42\" r=\"5\" fill=\"#fff\"/><path d=\"M46 54c3-7 17-7 20 0z\" fill=\"#fff\"/><rect x=\"78\" y=\"36\" width=\"44\" height=\"7\" rx=\"3.5\" fill=\"#E7C9A0\"/><rect x=\"78\" y=\"50\" width=\"32\" height=\"7\" rx=\"3.5\" fill=\"#EFD9BC\"/><rect x=\"38\" y=\"72\" width=\"84\" height=\"7\" rx=\"3.5\" fill=\"#EFD9BC\"/><circle cx=\"132\" cy=\"30\" r=\"15\" fill=\"#2FB67C\"/><path d=\"M125 30l5 5 9-10\" fill=\"none\" stroke=\"#fff\" stroke-width=\"3.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"], "4": ["#E6F6EE", "<svg width=\"170\" height=\"112\" viewBox=\"0 0 170 112\" aria-hidden=\"true\"><circle cx=\"26\" cy=\"26\" r=\"5\" fill=\"#FFC857\"/><circle cx=\"150\" cy=\"90\" r=\"6\" fill=\"#6C3FD9\"/><path d=\"M60 82l10-30 28-18c12-8 28-10 34-6 4 6 2 22-6 34L108 80l-30 10z\" fill=\"#fff\" stroke=\"#2FB67C\" stroke-width=\"3\" stroke-linejoin=\"round\"/><circle cx=\"112\" cy=\"50\" r=\"9\" fill=\"#6C3FD9\"/><path d=\"M60 82l-12 12 20-2m10-8l-4 18-10-10\" fill=\"#FFC857\"/><rect x=\"20\" y=\"86\" width=\"40\" height=\"8\" rx=\"3\" fill=\"#6C3FD9\"/><rect x=\"26\" y=\"78\" width=\"30\" height=\"8\" rx=\"3\" fill=\"#FF8FB1\"/></svg>"], "5": ["#FDEBF2", "<svg width=\"170\" height=\"112\" viewBox=\"0 0 170 112\" aria-hidden=\"true\"><circle cx=\"150\" cy=\"22\" r=\"5\" fill=\"#FFC857\"/><circle cx=\"22\" cy=\"90\" r=\"6\" fill=\"#6C3FD9\"/><path d=\"M85 10l44 16v30c0 26-18 42-44 50-26-8-44-24-44-50V26z\" fill=\"#fff\" stroke=\"#D6457F\" stroke-width=\"3\" stroke-linejoin=\"round\"/><rect x=\"66\" y=\"52\" width=\"38\" height=\"30\" rx=\"7\" fill=\"#6C3FD9\"/><path d=\"M74 52v-8a11 11 0 0 1 22 0v8\" fill=\"none\" stroke=\"#6C3FD9\" stroke-width=\"5\"/><circle cx=\"85\" cy=\"66\" r=\"4\" fill=\"#fff\"/></svg>"]};
  const ONB_ICON = {"0": "<svg width=\"56\" height=\"56\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><circle cx=\"28\" cy=\"28\" r=\"28\" fill=\"#fff\"/><circle cx=\"28\" cy=\"21\" r=\"9\" fill=\"#6C3FD9\"/><path d=\"M12 46c2-12 30-12 32 0z\" fill=\"#FFC857\"/><rect x=\"34\" y=\"30\" width=\"6\" height=\"12\" rx=\"3\" fill=\"#D6457F\"/></svg>", "1": "<svg width=\"56\" height=\"56\" viewBox=\"0 0 56 56\" aria-hidden=\"true\"><circle cx=\"28\" cy=\"28\" r=\"28\" fill=\"#fff\"/><rect x=\"10\" y=\"14\" width=\"36\" height=\"24\" rx=\"4\" fill=\"#2FB67C\"/><path d=\"M16 24h14M16 30h20\" stroke=\"#fff\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M22 38l-4 8M34 38l4 8\" stroke=\"#6C3FD9\" stroke-width=\"3\" stroke-linecap=\"round\"/></svg>"};
  const onbSec = (n, title, sub, body) => `<section class="onb-sec"><div class="onb-head" style="background:${ONB_ART[n][0]}"><div class="onb-t"><span class="onb-n">${n}</span><div><h2>${title}</h2><p>${sub}</p></div></div>${ONB_ART[n][1]}</div><div class="onb-body">${body}</div></section>`;
  const onbTint = (title, items) => `<div class="onb-tint"><b>${title}</b><ul>${items.map(i => `<li>${i}</li>`).join('')}</ul></div>`;
  const onbNote = (t, warn) => `<div class="onb-note${warn ? ' warn' : ''}">${t}</div>`;
  const onbVid = (icon, tag, title, pts) => `<div class="onb-vid"><div class="onb-vh">${ONB_ICON[icon]}<span class="onb-tag">${tag}</span></div><b>${title}</b><ul>${pts.map(i => `<li>${i}</li>`).join('')}</ul></div>`;
  const onboardEn = () => {
    const play = '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8.5l6 3.5-6 3.5z" fill="#fff"/></svg>';
    const s1 = onbSec(1, 'Make two videos', 'About 2 minutes each, landscape',
      `<div class="onb-land"><div class="onb-clip">${play}<span>16:9 · landscape · about 2 min</span></div>${onbNote('<b>A kind request, respected mentor:</b> to suit our platform, we are collecting the videos in <b>landscape</b> mode. If it is convenient, we humbly ask you to hold your phone sideways while recording. These videos are the most important part of your profile and your courses, and a little care here builds real trust with students and parents. Thank you for your time and effort.')}</div>`
      + onbNote('<b>Language of the videos:</b> please use whichever suits each course: Bangla, English, or a comfortable mix of both. Speak the way you would naturally teach your students in class.')
      + `<div class="onb-row">${onbVid(0, 'Video 1 · once', 'Your own introduction', ['Your name and what you teach', 'Educational background and work experience', 'Voluntary or extra-curricular experience', 'A short story of how you grew up', 'How you help students, and a success story if you like'])}${onbVid(1, 'Video 2 · one per course', 'Course introduction', ['What makes this course special', 'How students will benefit', 'Who this course is important for', 'The outcomes of the course', 'Your experience with this subject and why you teach it'])}</div>`);
    const s2 = onbSec(2, 'Upload and share the links', 'On both YouTube and Google Drive',
      `<div class="onb-row">${onbTint('On YouTube', ['Kindly upload the video to YouTube', 'Set visibility to <b>Public</b>', 'Copy the link'])}${onbTint('On Google Drive', ['Upload both videos into one folder', 'Share → General access: <b>Anyone with the link</b> (Viewer)', 'Copy the folder link'])}</div>`
      + onbNote('<b>Where to paste the links:</b> the <b>YouTube</b> link of your intro video goes into your <b>Web profile</b> (video field), and the YouTube link of each course goes into the course form. The <b>Google Drive</b> links go into <b>Mentor’s Content</b> in your profile. Mentor’s Content is private: nobody on the website can see it, only the Chaatro team. Your intro video is mandatory, and each course needs its own video.')
      + '<a class="btn btn-p btn-sm onb-go" href="#t-profile" data-onb-tab="content">Open Mentor’s Content</a>');
    const s3 = onbSec(3, 'Get your web profile ready', 'Profile → Web profile tab',
      '<p class="onb-p">We kindly request you to open your profile and complete the Web profile. The white boxes inside each card are the ones for you to fill in.</p>'
      + `<div class="onb-row">${onbTint('What to fill in', ['One-line headline and bio', 'Education and experience', 'Certificates, achievements, specialities'])}${onbTint('Video', ['Paste the YouTube link of Video 1 (your introduction) into the Web profile video field', 'Paste the Google Drive link of Video 1 into <b>Mentor’s Content</b> (private)', 'When everything is filled, press <b>Submit</b>'])}</div>`
      + onbNote('Your <b>course launch</b> option opens right after you submit. Until then the “New course” button stays closed, and we thank you for your patience.', true)
      + '<a class="btn btn-p btn-sm onb-go" href="#t-profile">Open my profile</a>');
    const s4 = onbSec(4, 'Launch your course', 'After your profile is submitted',
      `<div class="onb-row">${onbTint('Create the course', ['Choose the course type', 'Select classes, timing and the rest of the form', 'Paste the YouTube link of the course intro video (Video 2) into the course form', 'Fill the rest briefly and precisely', 'Save it as a draft, add the course’s Google Drive link in <b>Mentor’s Content</b>, then submit it for approval'])}${onbTint('Add sections', ['Add one or two sections', 'Each section has its own days, time and start date', 'New sections go live without admin approval'])}</div>`
      + onbNote('<b>Our gentle recommendation:</b> we suggest starting your first course as <b>1-to-1</b>. You are most welcome to add more sections and to launch <b>1-to-7</b> courses later. The system does not block this; it is only a suggestion for a good start.')
      + onbNote('<b>Bundle courses:</b> if we would like to offer one of your courses as part of a bundle, we will always speak with you first, with respect, and then set up the bundle from the admin side.')
      + '<a class="btn btn-p btn-sm onb-go" href="#t-new">Create a course</a>');
    const s5 = onbSec(5, 'Video rights and data security', 'Protecting you and the platform',
      `<div class="onb-row">${onbTint('Copyright', ['Copyright of the videos stays with both you and Chaatro.com', 'We may use them for our marketing and for selling courses'])}${onbTint('Data security', ['The videos will never be shared outside the platform', 'We keep data security strict, with great care', 'That is why these videos are an important asset for us'])}</div>`);
    const glance = '<aside class="onb-side"><b>Five steps at a glance</b><ol><li>Make two videos</li><li>Upload and share links</li><li>Web profile ready</li><li>Launch your course</li><li>Rights and security</li></ol></aside>';
    return `<div class="onb"><div class="onb-hero"><h1>Launch your first course</h1><p>Respected Mentor, thank you for being with us. Your course launch opens once your web profile and two videos are ready. We kindly ask you to take the steps one by one, and we are always here to help.</p></div><div class="onb-grid"><div class="onb-main">${s1}${s2}${s3}${s4}${s5}</div>${glance}</div></div>`;
  };

  const onboardBn = () => {
    const play = '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M10 8.5l6 3.5-6 3.5z" fill="#fff"/></svg>';
    const s1 = onbSec(1, 'দুটি ভিডিও বানান', 'প্রতিটি প্রায় ২ মিনিট, ল্যান্ডস্কেপ', 
      `<div class="onb-land"><div class="onb-clip">${play}<span>১৬:৯ · ল্যান্ডস্কেপ · প্রায় ২ মিনিট</span></div>${onbNote('<b>সম্মানিত মেন্টর, একটি বিনীত অনুরোধ:</b> আমাদের প্ল্যাটফর্মের জন্য ভিডিওগুলো <b>ল্যান্ডস্কেপ</b> (আড়াআড়ি) মোডে নেওয়া হচ্ছে। সুবিধা হলে রেকর্ড করার সময় ফোনটি আড়াআড়ি ধরার অনুরোধ রইল। এই ভিডিওগুলো আপনার প্রোফাইল ও কোর্সের সবচেয়ে গুরুত্বপূর্ণ অংশ; একটু যত্ন নিলে স্টুডেন্ট ও অভিভাবকদের আস্থা তৈরি হয়। আপনার সময় ও পরিশ্রমের জন্য ধন্যবাদ।')}</div>`
      + onbNote('<b>ভিডিওর ভাষা:</b> প্রতিটি কোর্সের জন্য যেটি উপযুক্ত সেটিই ব্যবহার করুন: বাংলা, ইংরেজি, অথবা দুটির স্বাচ্ছন্দ্যের মিশ্রণ। ক্লাসে স্টুডেন্টদের যেভাবে স্বাভাবিকভাবে পড়ান, সেভাবেই বলুন।')
      + `<div class="onb-row">${onbVid(0, 'ভিডিও ১ · একবার', 'আপনার নিজের পরিচিতি', ['আপনার নাম ও কী পড়ান', 'শিক্ষাগত যোগ্যতা ও কাজের অভিজ্ঞতা', 'স্বেচ্ছাসেবী বা সহ-পাঠ্যক্রমিক অভিজ্ঞতা', 'কীভাবে বড় হয়েছেন তার সংক্ষিপ্ত গল্প', 'স্টুডেন্টদের কীভাবে সাহায্য করেন; চাইলে একটি সাফল্যের গল্প'])}${onbVid(1, 'ভিডিও ২ · প্রতি কোর্সে একটি', 'কোর্সের পরিচিতি', ['এই কোর্সটি কেন বিশেষ', 'স্টুডেন্টরা কীভাবে উপকৃত হবে', 'কোর্সটি কাদের জন্য গুরুত্বপূর্ণ', 'কোর্সের ফলাফল কী হবে', 'এই বিষয়ে আপনার অভিজ্ঞতা ও কেন পড়ান'])}</div>`);
    const s2 = onbSec(2, 'আপলোড করুন ও লিংক দিন', 'YouTube ও Google Drive — দুই জায়গাতেই',
      `<div class="onb-row">${onbTint('YouTube-এ', ['ভিডিওটি YouTube-এ আপলোড করুন', 'ভিজিবিলিটি দিন <b>Public</b>', 'লিংকটি কপি করুন'])}${onbTint('Google Drive-এ', ['দুটি ভিডিও একটি ফোল্ডারে আপলোড করুন', 'Share → General access: <b>Anyone with the link</b> (Viewer)', 'ফোল্ডারের লিংক কপি করুন'])}</div>`
      + onbNote('<b>লিংক কোথায় বসাবেন:</b> আপনার পরিচিতি ভিডিওর <b>YouTube</b> লিংক যাবে <b>ওয়েব প্রোফাইলের</b> ভিডিও ঘরে, আর প্রতিটি কোর্সের YouTube লিংক যাবে কোর্সের ফর্মে। <b>Google Drive</b> লিংকগুলো যাবে প্রোফাইলের <b>Mentor’s Content</b>-এ। Mentor’s Content প্রাইভেট: ওয়েবসাইটে কেউ এটি দেখতে পায় না, শুধু Chaatro টিম দেখতে পায়। আপনার পরিচিতি ভিডিও বাধ্যতামূলক, এবং প্রতিটি কোর্সের নিজস্ব ভিডিও লাগবে।')
      + '<a class="btn btn-p btn-sm onb-go" href="#t-profile" data-onb-tab="content">Mentor’s Content খুলুন</a>');
    const s3 = onbSec(3, 'ওয়েব প্রোফাইল তৈরি করুন', 'প্রোফাইল → ওয়েব প্রোফাইল ট্যাব',
      '<p class="onb-p">অনুগ্রহ করে প্রোফাইল খুলে ওয়েব প্রোফাইলটি সম্পূর্ণ করুন। প্রতিটি কার্ডের ভেতরের সাদা বক্সগুলো আপনার পূরণ করার জন্য।</p>'
      + `<div class="onb-row">${onbTint('যা পূরণ করবেন', ['এক লাইনের হেডলাইন ও বায়ো', 'শিক্ষা ও অভিজ্ঞতা', 'সার্টিফিকেট, অর্জন, বিশেষত্ব'])}${onbTint('ভিডিও', ['ভিডিও ১ (আপনার পরিচিতি)-এর YouTube লিংক ওয়েব প্রোফাইলের ভিডিও ঘরে দিন', 'ভিডিও ১-এর Google Drive লিংক <b>Mentor’s Content</b>-এ দিন (প্রাইভেট)', 'সব পূরণ হলে <b>Submit</b> চাপুন'])}</div>`
      + onbNote('Submit করার পরপরই আপনার <b>কোর্স চালুর</b> সুযোগ খুলে যায়। তার আগে “নতুন কোর্স” বাটন বন্ধ থাকবে; আপনার ধৈর্যের জন্য ধন্যবাদ।', true)
      + '<a class="btn btn-p btn-sm onb-go" href="#t-profile">আমার প্রোফাইল খুলুন</a>');
    const s4 = onbSec(4, 'আপনার কোর্স চালু করুন', 'প্রোফাইল সাবমিট হওয়ার পর',
      `<div class="onb-row">${onbTint('কোর্স তৈরি', ['কোর্সের ধরন বেছে নিন', 'ক্লাস, সময় ও ফর্মের বাকি অংশ পূরণ করুন', 'কোর্সের পরিচিতি ভিডিও (ভিডিও ২)-এর YouTube লিংক কোর্সের ফর্মে দিন', 'বাকিটা সংক্ষেপে ও সঠিকভাবে লিখুন', 'ড্রাফট হিসেবে সেভ করুন, <b>Mentor’s Content</b>-এ কোর্সের Google Drive লিংক দিন, তারপর অনুমোদনের জন্য পাঠান'])}${onbTint('সেকশন যোগ', ['এক বা দুটি সেকশন যোগ করুন', 'প্রতিটি সেকশনের নিজস্ব দিন, সময় ও শুরুর তারিখ', 'নতুন সেকশন অ্যাডমিন অনুমোদন ছাড়াই লাইভ হয়'])}</div>`
      + onbNote('<b>আমাদের বিনীত পরামর্শ:</b> প্রথম কোর্সটি <b>১-টু-১</b> দিয়ে শুরু করার পরামর্শ রইল। পরে আরও সেকশন যোগ করতে ও <b>১-টু-৭</b> কোর্স চালু করতে পারবেন। সিস্টেম এটি আটকায় না; এটি শুধু ভালো শুরুর একটি পরামর্শ।')
      + onbNote('<b>বান্ডল কোর্স:</b> আপনার কোনো কোর্স বান্ডলের অংশ করতে চাইলে আমরা সবসময় আগে আপনার সাথে সম্মানের সাথে কথা বলব, তারপর অ্যাডমিন থেকে বান্ডল তৈরি করব।')
      + '<a class="btn btn-p btn-sm onb-go" href="#t-new">কোর্স তৈরি করুন</a>');
    const s5 = onbSec(5, 'ভিডিওর অধিকার ও ডেটা নিরাপত্তা', 'আপনাকে ও প্ল্যাটফর্মকে সুরক্ষা',
      `<div class="onb-row">${onbTint('কপিরাইট', ['ভিডিওগুলোর কপিরাইট আপনার ও Chaatro.com — দুজনেরই থাকবে', 'আমরা এগুলো মার্কেটিং ও কোর্স বিক্রিতে ব্যবহার করতে পারি'])}${onbTint('ডেটা নিরাপত্তা', ['ভিডিও কখনো প্ল্যাটফর্মের বাইরে শেয়ার করা হবে না', 'আমরা অত্যন্ত যত্নে ডেটা নিরাপত্তা কঠোরভাবে রাখি', 'তাই এই ভিডিওগুলো আমাদের জন্য গুরুত্বপূর্ণ সম্পদ'])}</div>`);
    const glance = '<aside class="onb-side"><b>পাঁচ ধাপ এক নজরে</b><ol><li>দুটি ভিডিও বানান</li><li>আপলোড করে লিংক দিন</li><li>ওয়েব প্রোফাইল তৈরি</li><li>কোর্স চালু করুন</li><li>অধিকার ও নিরাপত্তা</li></ol></aside>';
    return `<div class="onb"><div class="onb-hero"><h1>আপনার প্রথম কোর্স লঞ্চ করুন</h1><p>সম্মানিত মেন্টর, আমাদের সাথে থাকার জন্য ধন্যবাদ। আপনার ওয়েব প্রোফাইল ও দুটি ভিডিও তৈরি হলেই কোর্স চালুর সুযোগ খুলে যায়। অনুগ্রহ করে ধাপগুলো একে একে সম্পন্ন করুন; আমরা সবসময় সাহায্যের জন্য আছি।</p></div><div class="onb-grid"><div class="onb-main">${s1}${s2}${s3}${s4}${s5}</div>${glance}</div></div>`;
  };
  /* the admin can set a YouTube guide video (Website settings); when set, it plays at the top of the onboarding guide */
  const onbVideo = () => {
    const b = window.SITE && SITE.data && SITE.data.brand, u = b && b.onboardVideo; if (!u || !window.CH || !CH.ytId(u)) return '';
    return `<div class="onb-guide-v">${CH.player(u, '', T('অনবোর্ডিং ভিডিও', 'Onboarding video'))}<p class="mute">${T('শুরু করার আগে এই ছোট ভিডিওটি দেখে নিন।', 'Please watch this short video before you start.')}</p></div>`;
  };
  const onboardView = () => onbVideo() + (window.CH && CH.lang() === 'bn' ? onboardBn() : onboardEn());

  /* Every page of the mentor portal (its key is the address: #t-<key>) ... */
  const PAGES = () => ({
    home: [T('ড্যাশবোর্ড', 'Dashboard'), 'home'], onboard: [T('প্রথম কোর্স লঞ্চ করুন', 'Launch your first course'), 'award'],
    courses: [T('কোর্স', 'Courses'), 'book'], coupons: [T('কুপন ও রেফারেল', 'Coupons & referral'), 'users'],
    schedule: [T('শিডিউল', 'Schedule'), 'calendar'], classlink: [T('সেট ক্লাস লিংক', 'Set class link'), 'phone'], makeup: [T('মেকআপ ক্লাস', 'Make-up class'), 'calendar'],
    demo: [T('ইন্ট্রো ক্লাস (ফ্রি)', 'Intro class (free)'), 'calendar'], webinars: [T('ওয়েবিনার', 'Webinars'), 'users'],
    students: [T('স্টুডেন্ট', 'Students'), 'users'], reviews: [T('রিভিউ', 'Reviews'), 'check'],
    messages: [T('মেসেজ', 'Messages'), 'chat'], notices: [T('নোটিশ ও রেজাল্ট', 'Notices & results'), 'file'], files: [T('কোর্সের ফাইল', 'Course files'), 'file'],
    earnings: [T('আয়', 'Earnings'), 'award'],
    profile: [T('প্রোফাইল ও ভেরিফিকেশন', 'Profile & verification'), 'user'], blog: [T('ব্লগ লিখুন', 'Write a blog'), 'file'], support: [T('সাপোর্ট', 'Support'), 'phone'], policies: [T('পলিসি', 'Policies'), 'shield'],
  });
  /* ... and the ten things in the side menu. Each opens its first page; its other pages are the tabs at the top of the page
     (subTabs below). No page was removed and every old address (#t-notices, #t-coupons, …) still opens the same page. */
  const GROUPS = () => [
    { k: 'home', l: T('ড্যাশবোর্ড', 'Dashboard'), i: 'home', subs: ['home'] },
    { k: 'courses', l: T('আমার কোর্স', 'My courses'), i: 'book', subs: ['courses', 'coupons'], extra: ['edit', 'new', 'requests', 'course'] },
    { k: 'schedule', l: T('ক্লাস', 'Classes'), i: 'calendar', subs: ['schedule', 'classlink', 'makeup', 'demo', 'webinars'] },
    { k: 'students', l: T('স্টুডেন্ট', 'Students'), i: 'users', subs: ['students', 'reviews'] },
    { k: 'messages', l: T('কোর্স রুম', 'Course room'), i: 'chat', subs: ['messages', 'notices', 'files'] },
    { k: 'earnings', l: T('আয়', 'Earnings'), i: 'award', subs: ['earnings'] },
    { k: 'profile', l: T('প্রোফাইল ও ভেরিফিকেশন', 'Profile & verification'), i: 'user', subs: ['profile'] },
    /* the owner wants these three as menu items of their own, not tabs */
    { k: 'blog', l: T('ব্লগ লিখুন', 'Write a blog'), i: 'file', subs: ['blog'] },
    { k: 'support', l: T('সাপোর্ট', 'Support'), i: 'phone', subs: ['support'] },
    { k: 'policies', l: T('পলিসি', 'Policies'), i: 'shield', subs: ['policies'] },
  ];
  /* a mentor whose every course runs in the site's classroom has no class link to set: that tab is left out (the page still opens by its address) */
  const noLinkPage = () => { const cs = (S.data && S.data.courses) || []; return SCH.loaded && cs.length > 0 && cs.every(c => ((SCH.video || {})[c.id] || {}).mode === 'room'); };
  const subsOf = g => g.subs.filter(k => !(k === 'classlink' && noLinkPage()));
  const NAV = () => {
    const first = isPending() || (S.data && ((S.data.courses || []).length + (S.data.requests || []).length > 0)) ? [] : [{ k: 'onboard', l: PAGES().onboard[0], i: 'award', subs: ['onboard'] }];
    const g = GROUPS();
    return [g[0], ...first, ...g.slice(1)].map(x => Object.assign({}, x, { also: x.subs.concat(x.extra || []) }));
  };
  /* the red number on Course room: messages in my courses that I have not read yet. Worked out when the menu is drawn,
     after the page itself, so opening a course's messages takes them off the number at once. */
  const unreadMark = () => { const un = !isPending() && PX.room && PX.room.unread ? PX.room.unread() : 0; return un ? `<em data-unread>${n(un)}</em>` : ''; };
  /* the tabs of a menu item with more than one page */
  const subTabs = (g, sec) => {
    const subs = g ? subsOf(g) : [], P = PAGES(); if (subs.length < 2) return '';
    const on = subs.includes(sec) ? sec : g.k;
    return `<nav class="pt-subs" aria-label="${esc(String(g.l))}">${subs.map(k => `<a href="#t-${k}"${k === on ? ' aria-current="page"' : ''}>${P[k][0]}</a>`).join('')}</nav>`;
  };
  const LIVE = ['webinars', 'demo', 'home', 'courses', 'edit', 'new', 'requests', 'coupons', 'profile', 'earnings', 'notices', 'support', 'schedule', 'classlink', 'makeup', 'students', 'reviews', 'policies', 'files', 'messages', 'blog', 'course', 'onboard'];
  const comingSoon = title => `<div class="alert warn" style="margin-bottom:1rem"><div><b>${T('এই অংশটি এখনো চালু হয়নি', 'This section is not active yet')}</b><p>${T('মেন্টর পোর্টালের টুলগুলো ধাপে ধাপে আসল ডেটার সঙ্গে যুক্ত হচ্ছে। যুক্ত হলে এখানে আসল তথ্য দেখা যাবে — ততক্ষণ নকল কিছু দেখানো হচ্ছে না।', 'The mentor tools are being connected to real data step by step. Real information will appear here once connected — no sample data is shown in the meantime.')}</p></div></div>`
    + (title === T('সাপোর্ট', 'Support') ? UI.card(T('সাপোর্ট', 'Support'), `<p>${T('কোনো সমস্যা হলে যোগাযোগ করুন:', 'For any problem, contact us:')} <b>hello@chaatro.com</b></p>`) : '');

  /* shown on every page while a teacher application is still under review (or was not approved) */
  const pendingView = () => {
    if (A.teacherStatus === 'rejected') return msg(T('আবেদন অনুমোদিত হয়নি', 'Application not approved'), T('আপনার মেন্টর আবেদনটি অনুমোদিত হয়নি। বিস্তারিত জানতে সাপোর্টে যোগাযোগ করুন।', 'Your mentor application was not approved. Please contact Support for details.'));
    return `<div class="alert warn"><div><b>${T('ভেরিফিকেশনের অপেক্ষায়', 'Awaiting verification')}</b><p>${T('আপনার ভেরিফিকেশন চলছে, অনুগ্রহ করে অপেক্ষা করুন। ভেরিফিকেশন সম্পূর্ণ হলে আপনার পোর্টাল চালু হয়ে যাবে এবং আপনি আপনার কোর্স দিয়ে শুরু করতে পারবেন।', 'Your verification is in progress — please wait. Once it is complete your portal goes live and you can start with your course.')}</p></div></div>`
      + UI.card(T('মেন্টর পোর্টাল', 'Mentor portal'), `<p class="soft">${T('পোর্টাল চালু হলে এখানে আপনার কোর্স, ক্লাস, স্টুডেন্ট ও আয় দেখা যাবে। ততক্ষণ পর্যন্ত কোনো তথ্য দেখানো হচ্ছে না — অনুগ্রহ করে পোর্টালে চোখ রাখুন।', 'Once your portal is live, your courses, classes, students and earnings appear here. Until then no data is shown — please keep an eye on your portal.')}</p><p class="soft">${T('কোনো প্রশ্ন থাকলে', 'Questions?')} <a href="#contact">${T('যোগাযোগ করুন', 'Contact us')}</a>।</p>`);
  };

  /* ---------- shell (same look as the admin / student portals) ---------- */
  PX.teacherLive = (sec, arg) => {
    PX.S.role = 't';
    sec = sec || 'home';
    const nav = NAV(), has = x => x.k === sec || (x.also || []).includes(sec), cur = nav.find(has);
    /* applied to teach but not yet approved: every page shows a "get verified" message; no real data is shown */
    const pending = isPending();
    let body;
    if (pending && A.teacherStatus === 'rejected') body = pendingView() + (PX.switchBlock ? PX.switchBlock() : '');
    else if (pending && (sec === 'new' || sec === 'edit' || sec === 'course')) body = UI.card(T('নতুন কোর্স তৈরি', 'Create a course'), `<p class="soft">${T('ভেরিফিকেশন সম্পূর্ণ হলে আপনার পোর্টাল চালু হয়ে যাবে এবং এখান থেকেই আপনার কোর্স দিয়ে শুরু করতে পারবেন।', 'Once your verification is complete your portal goes live and you can start with your course right here.')}</p>`);
    else if (sec === 'home') body = homeView();
    else if (sec === 'onboard') body = pending ? pendingView() : onboardView();
    else if (sec === 'requests') body = requestsView();
    else if (sec === 'new') body = newView();
    else if (sec === 'edit') body = editView(arg);
    else if (sec === 'course') body = courseView(arg);
    else if (sec === 'courses') body = coursesView();
    else if (sec === 'coupons') body = couponsView();
    else if (sec === 'earnings') body = payoutView();
    else if (sec === 'notices') body = noticesView();
    else if (sec === 'files') body = filesView();
    else if (sec === 'messages') body = messagesView();
    else if (sec === 'blog') body = blogView();
    else if (sec === 'schedule') body = scheduleView();
    else if (sec === 'classlink' || sec === 'makeup') body = clView(sec);
    else if (sec === 'webinars') body = pending ? pendingView() : (PX.webMentor ? PX.webMentor() : '');   /* the mentor's webinars and the names of who registered: js/portal-webinar.js */
    else if (sec === 'demo') body = pending ? pendingView() : (PX.demoMentor ? PX.demoMentor() : '');   /* free introductory classes: js/portal-demo.js */
    else if (sec === 'students') body = studentsView();
    else if (sec === 'reviews') body = reviewsView();
    else if (sec === 'policies') body = policiesView();
    else if (sec === 'support') body = supportView();
    else if (sec === 'profile') body = profileView();
    else if (cur) body = comingSoon(String(cur.l));
    else body = msg(T('পেজ পাওয়া যায়নি', 'Page not found'), '');
    const title = sec === 'course' ? T('কোর্স', 'Course') : sec === 'edit' ? T('কোর্স সম্পাদনা', 'Edit course') : sec === 'new' ? T('নতুন কোর্স তৈরি', 'Create course') : PAGES()[sec] ? String(PAGES()[sec][0]) : cur ? String(cur.l) : T('মেন্টর পোর্টাল', 'Mentor portal');
    if (cur) body = subTabs(cur, sec) + body;   /* the other pages of this menu item */
    PX.S.sec = sec; PX.S.title = title;
    if (pending && A.teacherStatus !== 'rejected') body = `<div class="alert warn pend-bar"><div><b>${T('ভেরিফিকেশনের অপেক্ষায়', 'Awaiting verification')}</b><p>${T('আপনার ভেরিফিকেশন চলছে, অনুগ্রহ করে অপেক্ষা করুন। ভেরিফিকেশন সম্পূর্ণ হলে আপনার পোর্টাল চালু হয়ে যাবে এবং আপনি আপনার কোর্স দিয়ে শুরু করতে পারবেন। ততক্ষণ পোর্টালের সব পেজ ঘুরে দেখতে পারবেন, তবে কিছু তৈরি বা পরিবর্তন করা যাবে না। অনুগ্রহ করে পোর্টালে চোখ রাখুন।', 'Your verification is in progress — please wait. Once it is complete your portal goes live and you can start with your course. Until then you can look around every page, but nothing can be created or changed. Please keep an eye on your portal.')} <a href="#t-support">${T('প্রশ্ন থাকলে সাপোর্টে লিখুন।', 'Questions? Write to Support.')}</a></p></div></div>` + body;
    if (!pending && (sec === 'new' || sec === 'edit')) setTimeout(restoreDraft, 0);   /* bring back any saved draft once the form is in the page */
    return `<div class="pt pt-t ${pending ? 'pt-pending' : ''} ${PX.S.collapsed ? 'pt-collapsed' : ''}"><aside class="pt-side ${PX.S.side ? 'open' : ''}" id="pt-side">
      <a class="pt-logo" href="#home"><img src="img/logo.png" alt="Chaatro.com" width="400" height="120"></a>
      <nav aria-label="teacher">${nav.map(x => `<a href="#t-${x.k}" ${x === cur ? 'aria-current="page"' : ''}>${CH.ic(x.i)}<span>${x.l}</span>${x.k === 'messages' ? unreadMark() : ''}${LIVE.includes(x.k) ? '' : `<small class="adm-soon">${T('শিগগির', 'Soon')}</small>`}</a>`).join('')}</nav>
      <div class="pt-foot"><a href="#home">${T('সাইটে ফিরুন', 'Back to site')}</a><a href="#home" data-act="logout">${T('লগআউট', 'Log out')}</a></div></aside>
      <div class="pt-main"><header class="pt-top"><button class="burger pt-burger" data-pa="side" aria-label="menu">${CH.ic('menu')}</button><h1>${title}</h1><div class="pt-tools"><button class="lang" data-act="lang">${CH.ic('globe')}<span>${bn() ? 'EN' : 'বাংলা'}</span></button>${window.CHUM ? CHUM.html(A.user.name, A.user.email, 32) : `<span class="pt-user"><span class="av" style="--s:32px;--c:#8C52FF">${esc(String(A.user.name || 'T').charAt(0).toUpperCase())}</span><b title="${esc(A.user.email || '')}">${esc(A.user.name || A.user.email || '')}</b></span>`}</div></header>
      <div class="pt-body">${body}</div></div>${PX.S.side ? '<div class="pt-scrim" data-pa="side"></div>' : ''}</div>`;
  };

  /* ---------- the course form: for a real teacher it saves to the server, not the demo's in-memory list ----------
     The demo's PX.FORMS.newcourse (js/portal-teacher.js) still runs unchanged for the public preview and for a real
     admin (data-admin on the form). Only a signed-in teacher's own form is redirected here. */
  const origNewcourse = PX.FORMS.newcourse;
  PX.FORMS.newcourse = function (f, d) {
    const live = !!(A.user && A.role === 'teacher' && !f.dataset.admin);
    if (!live) return origNewcourse.call(this, f, d);

    /* same client-side checks the demo form does, so the teacher sees friendly messages before the server replies */
    d.formats = [].concat(d.formats || []).slice(0, 1);
    const plans = PX.buildPlans(d);
    const SL = PX.slotsOf(d); if (SL.err) { PX.toast(SL.err); return; }
    if (!(d.days || []).length || !(d.formats || []).length) { PX.toast(T('ক্লাসের দিন ও ধরন বেছে নিন', 'Pick class days and a class type')); return; }
    if (!d.free && !(d.formats || []).every(x => plans[x])) { PX.toast(T('বেছে নেওয়া ধরনের জন্য অন্তত একটি মেয়াদের দাম দিন', 'Add at least one priced tenure for the chosen class type')); return; }
    const ye = PX.courseNeeds(d); if (ye) { const e = f.querySelector('[data-yte]'); if (e && /ইউটিউব|YouTube/.test(ye)) e.textContent = ye; PX.toast(ye, true); return; }

    if (d.status === 'review' && PX.words) { const wn = PX.words(d.desc); if (wn < PX.DESC_MIN || wn > PX.DESC_MAX) { PX.toast(wn < PX.DESC_MIN ? T('কোর্সের বিবরণ কমপক্ষে ৫০ শব্দের হতে হবে (এখন ' + n(wn) + ')।', 'The course description needs at least 50 words (now ' + wn + ').') : T('কোর্সের বিবরণ সর্বোচ্চ ২৫০ শব্দের হতে পারে (এখন ' + n(wn) + ')।', 'The course description can have at most 250 words (now ' + wn + ').'), true); const ta = f.querySelector('#pf-desc'); if (ta) ta.focus(); return; } }
    const id = (f.dataset.id || '').trim();
    const version = id && editVer.id === id ? editVer.version : undefined;
    const op = d.status === 'review' ? 'submit' : 'save';
    const data = { free: !!d.free, title: d.title, program: d.program, subject: d.subject, subjectsMore: PX.moreSubs(d.subject, [d.subject2, d.subject3]), programOther: d.program === 'other' ? (d.program_other || '').trim().slice(0, 80) : '', subjectOther: d.subject === 'other' ? (d.subject_other || '').trim().slice(0, 80) : '', kind: d.kind, medium: d.medium || 'bangla', weeks: +d.weeks, cpw: +d.cpw, days: SL.days, slots: SL.slots, slots2: SL.slots2, dur: SL.dur, time: SL.time, formats: d.formats, desc: d.desc || '', video: (d.video || '').trim(), thumb: d.thumb || '', plans, topics: PX.ccTopics(d.topics_raw), start: (d.start || '').trim() };
    if (id) data.id = id;

    const btn = f.querySelector('button[type=submit],button:not([type])');
    if (btn) btn.disabled = true;
    api('/api/teacher', version != null ? { op, data, version } : { op, data }).then(r => {
      if (btn) btn.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) {
        if (op === 'submit') OK(T('আপনার কোর্সটি অ্যাডমিন রিভিউয়ের জন্য সফলভাবে জমা হয়েছে। অনুমোদন হলে সাইটে লাইভ হবে।', 'Your course has been successfully submitted for admin review. It goes live once approved.'), { title: T('কোর্স জমা হয়েছে', 'Course submitted'), keep: true });
        else PX.toast(T('খসড়া সংরক্ষিত হয়েছে', 'Draft saved'));
        clearDraft(f);   /* the work is saved on the server now; drop the local draft */
        S.data = null; editVer = { id: '', version: 0 }; location.hash = '#t-courses';
      } else {
        const c = r.j && r.j.code;
        if (c === 'NEEDS_DRAFT_FIRST') {   /* a new course is saved as a draft first; its Drive link is added, then it is submitted */
          api('/api/teacher', { op: 'save', data }).then(r2 => {
            if (r2.status === 200 && r2.j && r2.j.ok) { clearDraft(f); S.data = null; editVer = { id: '', version: 0 }; PX.S.tab = PX.S.tab || {}; PX.S.tab.tprof = 'content'; location.hash = '#t-profile'; PX.toast(T('খসড়া সংরক্ষিত হয়েছে। এবার মেন্টর্স কন্টেন্টে এই কোর্সের গুগল ড্রাইভ লিংক দিন, তারপর আমার কোর্স থেকে জমা দিন।', 'Saved as a draft. Now add this course’s Google Drive link in Mentor’s Content, then submit it from your courses.'), true); }
            else PX.toast(T('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'), true);
          });
          return;
        }
        PX.toast(
          c === 'ONBOARD_REQUIRED' ? T('নতুন কোর্স যোগ করতে আগে অনবোর্ডিং সম্পূর্ণ করুন (প্রোফাইল → জমা দিন)।', 'Please finish your onboarding first (Profile → Submit) to add a new course.')
          : c === 'NEEDS_THUMB' ? T('কোর্সের থাম্বনেল ছবি দিন।', 'Please add the course thumbnail image.')
          : c === 'NEEDS_START' ? T('কোর্স শুরুর তারিখ দিন।', 'Please pick the course start date.')
          : c === 'NEEDS_TOPICS' ? T('কোর্স কন্টেন্টে অন্তত একটি হেডিং দিন।', 'Please add at least one heading to the course content.')
          : c === 'NEEDS_VIDEO' ? T('কোর্সের ইউটিউব ভিডিও লিংক দিন।', 'Please add the course’s YouTube video link.')
          : c === 'NEEDS_DRIVE' ? T('মেন্টর্স কন্টেন্টে এই কোর্সের গুগল ড্রাইভ লিংক আগে দিন।', 'Please add this course’s Google Drive link in Mentor’s Content first.')
          : r.status === 409 && c === 'COURSE_LIVE' ? T('কোর্সটি ইতিমধ্যে লাইভ — আর পরিবর্তন করা যাবে না।', 'This course is already live and can no longer be changed.')
          : r.status === 409 ? T('এটি এর মধ্যে বদলে গেছে। পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।', 'This changed in the meantime. Refresh the page and try again.')
          : r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.')
          : r.status === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.')
          : c === 'BAD_DESC' ? T('কোর্সের বিবরণ ৫০ থেকে ২৫০ শব্দের মধ্যে হতে হবে।', 'The course description must be 50 to 250 words.')
          : r.status === 400 ? T('তথ্য ঠিকভাবে পূরণ করুন।', 'Please fill the form correctly.')
          : T('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'), true);
        if (r.status === 409) { S.data = null; }
      }
    });
  };

  /* ---------- sections: add another batch of a live course, or change one ---------- */
  const secForm = (c, parentId) => {
    const ds = c ? (c.days || []) : [], tm = c && c.time ? (typeof c.time === 'object' ? (c.time.en || c.time.bn) : c.time) : '';
    const m = /^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/.exec(String(tm).trim()); let t24 = '';
    if (m) { let h = +m[1]; if (m[3]) { h = h % 12 + (/[Pp]/.test(m[3]) ? 12 : 0); } t24 = String(h).padStart(2, '0') + ':' + m[2]; }
    return `<div class="fld"><label>${T('ক্লাসের দিন', 'Class days')}</label><div class="ck-g">${['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].map(d => `<label class="ck"><input type="checkbox" data-secday value="${d}" ${ds.includes(d) ? 'checked' : ''}><span>${esc(L(DAYS[d]))}</span></label>`).join('')}</div></div>
      <div class="row"><div class="fld"><label for="sec-time">${T('ক্লাসের সময়', 'Class time')}</label><input id="sec-time" type="time" value="${esc(t24)}"></div>
      <div class="fld"><label for="sec-start">${T('শুরুর তারিখ', 'Start date')}</label><input id="sec-start" type="date" value="${esc((c && c.start) || '')}"></div></div>
      <div class="row"><div class="fld"><label for="sec-time2">${T('একই দিনে ২য় ক্লাস (ঐচ্ছিক)', '2nd class on the same day (optional)')}</label><input id="sec-time2" type="time" value="${esc(((c && c.slots2) && Object.values(c.slots2)[0]) || '')}"><small class="soft">${T('প্রথম ক্লাস শেষ হওয়ার অন্তত ৩০ মিনিট পরে।', 'At least 30 minutes after the first class ends.')}</small></div></div>
      <p class="soft sm">${T('সব ক্লাস দিনে একই সময়। আসন সংখ্যা কোর্সের ধরন থেকে আসে: ১-টু-১ হলে ১ জন, গ্রুপ হলে কোর্সের ব্যাচ সংখ্যা।', 'Every class day uses this time. Seats follow the course type: 1 student in a 1-to-1 course, the batch size in a group course.')}</p>
      <small class="err" id="sec-err" role="alert"></small>
      <button class="btn btn-p btn-block" type="button" data-tl="secsave" data-parent="${esc(parentId || '')}" data-id="${esc((c && c.id) || '')}">${T('সেভ করুন', 'Save')}</button>`;
  };
  const secOpen = (id, edit) => {
    const cs = (S.data && S.data.courses) || [], c = edit ? cs.find(x => x.id === id) : null;
    PX.modal(edit ? T('সেকশন সম্পাদনা', 'Edit section') : T('আরেকটি সেকশন যোগ করুন', 'Add another section'), secForm(c, edit ? (c && c.parent) : id));
  };
  const secSave = async b => {
    if (S.saving) return;
    const days = [...document.querySelectorAll('#pmodal [data-secday]:checked')].map(x => x.value), time = (document.getElementById('sec-time') || {}).value || '', start = (document.getElementById('sec-start') || {}).value || '';
    const er = document.getElementById('sec-err'), say = x => { if (er) er.textContent = x; };
    if (!days.length) return say(T('ক্লাসের অন্তত একটা দিন বেছে নিন', 'Pick at least one class day'));
    if (!time) return say(T('ক্লাসের সময় দিন', 'Enter the class time'));
    if (!start) return say(T('শুরুর তারিখ দিন', 'Enter the start date'));
    const time2 = (document.getElementById('sec-time2') || {}).value || '', slots2 = {}; if (time2) days.forEach(d => { slots2[d] = time2; });
    S.saving = true;
    const edit = !!b.dataset.id, r = await api('/api/teacher', edit ? { op: 'editsection', id: b.dataset.id, data: { days, time, start, slots2 } } : { op: 'addsection', parent: b.dataset.parent, data: { days, time, start, slots2 } });
    S.saving = false;
    if (r.status === 200 && r.j && r.j.ok) { PX.closeModal(); A.notify(edit ? T('সেকশন সেভ হয়েছে।', 'Section saved.') : T('নতুন সেকশন লাইভ হয়েছে।', 'The new section is live.'), false); S.data = null; PX.refresh(); return; }
    const c = r.j && r.j.code;
    say(c === 'BAD_SECOND' ? T('২য় ক্লাস প্রথম ক্লাস শেষ হওয়ার অন্তত ৩০ মিনিট পরে শুরু হতে হবে এবং একই দিনে শেষ হতে হবে', 'The 2nd class must start at least 30 minutes after the 1st class ends and finish the same day') : c === 'BAD_START' ? T('শুরুর তারিখ আজ বা তার পরে হতে হবে', 'The start date must be today or later') : c === 'TOO_MANY' ? T('এই কোর্সে আর সেকশন যোগ করা যাবে না', 'No more sections can be added to this course') : c === 'COURSE_OFF' ? T('কোর্সটি এখন বন্ধ আছে', 'This course is switched off') : r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.') : T('সেভ হয়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'));
  };

  /* ---------- withdraw / delete, each behind a short confirm ---------- */
  const confirmAct = (op, id, version) => {
    const isDel = op === 'delete';
    PX.modal(isDel ? T('কোর্স রিকোয়েস্ট মুছবেন?', 'Delete this course request?') : T('রিকোয়েস্ট প্রত্যাহার করবেন?', 'Withdraw this request?'),
      `<p>${isDel ? T('খসড়া / বাতিল হওয়া রিকোয়েস্টটি মুছে যাবে। এটি ফেরানো যাবে না।', 'The draft / rejected request will be removed. This cannot be undone.') : T('রিকোয়েস্টটি রিভিউ থেকে সরে খসড়ায় ফিরে যাবে। পরে আবার জমা দিতে পারবেন।', 'The request leaves review and goes back to draft. You can submit it again later.')}</p><div class="btns adm-confirm"><button class="btn btn-o" type="button" data-pa="close">${T('ফিরে যান', 'Go back')}</button><button class="btn btn-p" type="button" data-tl="do-${op}" data-id="${esc(id)}" data-ver="${version}">${isDel ? T('হ্যাঁ, মুছুন', 'Yes, delete') : T('হ্যাঁ, প্রত্যাহার করুন', 'Yes, withdraw')}</button></div>`);
  };
  const doAct = async (op, id, version) => {
    if (S.saving) return; S.saving = true; PX.closeModal();
    const r = await api('/api/teacher', { op, id, version: +version });
    S.saving = false;
    if (r.status === 200 && r.j && r.j.ok) {
      A.notify(op === 'delete' ? T('রিকোয়েস্ট মুছে ফেলা হয়েছে।', 'Request deleted.') : T('রিকোয়েস্ট খসড়ায় ফিরেছে।', 'Request moved back to draft.'), false);
    } else {
      const c = r.j && r.j.code;
      A.notify(
        r.status === 409 && (c === 'NOT_IN_REVIEW' || c === 'NOT_DELETABLE') ? T('এর মধ্যে অবস্থা বদলে গেছে। পেজটি রিফ্রেশ হলো।', 'The status changed in the meantime. The page has been refreshed.')
        : r.status === 409 ? T('এটি এর মধ্যে বদলে গেছে। পেজটি রিফ্রেশ হলো।', 'This changed in the meantime. The page has been refreshed.')
        : r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.')
        : r.status === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.')
        : T('কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।', 'Could not complete. Please try again.'), true);
    }
    S.data = null; PX.refresh();   /* always show what the database says now */
  };

  const inPendingBody = el => isPending() && /^#t(-|$)/.test(location.hash) && !/^#t-support/.test(location.hash) && el && el.closest && el.closest('.pt-t .pt-body');
  document.addEventListener('submit', e => { if (inPendingBody(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); pendingNote(); } }, true);
  document.addEventListener('click', e => {
    if (!inPendingBody(e.target)) return;
    const hit = e.target.closest('button, .upl, input[type=file], input[type=checkbox], input[type=radio], select');
    if (!hit || hit.closest('[data-pa="tab"], [data-rcopy], [data-rselect], [data-act="switchacct"]')) return;
    e.preventDefault(); e.stopImmediatePropagation(); pendingNote();
  }, true);
  document.addEventListener('click', e => {
    if (!(A.user && A.role === 'teacher' && /^#t(-|$)/.test(location.hash))) return;
    if (e.target.closest('.pt-t .pt-side nav a')) PX.S.side = false;
    const ed = e.target.closest('[data-tlped]');
    if (ed) { profEdit = ed.getAttribute('data-tlped') === '1'; if (PX.refresh) PX.refresh(); return; }
    const b = e.target.closest('[data-tl]'); if (!b) return;
    const a = b.dataset.tl;
    if (a === 'schday') { SCH.day = b.dataset.d; PX.refresh(); return; }
    if (a === 'blretry') { BL.err = ''; blogLoad(); return; }
    if (a === 'wbadd') { const box = b.closest('.fld').querySelector('.wb'); if (box) { const d = document.createElement('div'); d.innerHTML = wbRow(box.dataset.wb, null, !!box.dataset.d); box.appendChild(d.firstChild); const inp = box.lastElementChild.querySelector('input'); if (inp) inp.focus(); } return; }
    if (a === 'wbdel') { const row = b.closest('.wb-row'); if (row) row.remove(); return; }
    if (a === 'retry') { S.data = null; S.err = ''; PX.refresh(); }
    else if (a === 'secadd') secOpen(b.dataset.id, false);
    else if (a === 'secedit') secOpen(b.dataset.id, true);
    else if (a === 'secsave') secSave(b);
    else if (a === 'wd') confirmAct('withdraw', b.dataset.id, b.dataset.ver);
    else if (a === 'del') confirmAct('delete', b.dataset.id, b.dataset.ver);
    else if (a === 'do-withdraw') doAct('withdraw', b.dataset.id, b.dataset.ver);
    else if (a === 'do-delete') doAct('delete', b.dataset.id, b.dataset.ver);
    else if (a === 'draft-discard') { const f = (b.closest && b.closest('form[data-pf="newcourse"]')) || curForm(); if (f) clearDraft(f); PX.refresh(); }
    else if (a === 'ndel') { if (b.dataset.id) delNotice(b.dataset.id); }
    else if (a === 'schcancel') PX.modal(T('ক্লাস বাতিল করবেন?', 'Cancel this class?'), `<p>${T('স্টুডেন্টরা দেখবে ক্লাসটি বাতিল হয়েছে।', 'Students will see this class as cancelled.')}</p><div class="btns adm-confirm"><button class="btn btn-o" type="button" data-pa="close">${T('ফিরে যান', 'Go back')}</button><button class="btn btn-p" type="button" data-tl="do-schcancel" data-id="${esc(b.dataset.id)}">${T('হ্যাঁ, বাতিল করুন', 'Yes, cancel')}</button></div>`);
    else if (a === 'do-schcancel') schCancel(b.dataset.id);
    else if (a === 'xretry') { const x = XV[b.dataset.k]; if (x) { x.d = null; x.err = ''; xLoad(b.dataset.k); } }
  });
  async function schCancel(id) {
    PX.closeModal();
    const r = await api('/api/admin/sessions', { op: 'cancel', id });
    if (r.status === 200 && r.j && r.j.ok) { A.notify(T('ক্লাস বাতিল হয়েছে।', 'Class cancelled.'), false); SCH.loaded = false; loadSessions(); }
    else A.notify(T('বাতিল করা যায়নি। আবার চেষ্টা করুন।', 'Could not cancel. Please try again.'), true);
  }
  async function delNotice(id) {
    const r = await api('/api/teacher', { op: 'noticedel', id });
    if (r.status === 200 && r.j && r.j.ok) { A.notify(T('নোটিশ মুছে ফেলা হয়েছে।', 'Notice deleted.'), false); S.data = null; PX.refresh(); }
    else A.notify(T('মুছে ফেলা যায়নি। আবার চেষ্টা করুন।', 'Could not delete. Please try again.'), true);
  }

  /* save the teacher's own public profile (the "Web profile" tab) */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-profile/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tlweb]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlwebe]'), btn = f.querySelector('button[type=submit]');
    if (er) er.textContent = ''; NOTE.web = '';
    const rowsOf = k => { const box = f.querySelector('.wb[data-wb="' + k + '"]'); if (!box) return [];
      return Array.prototype.map.call(box.querySelectorAll('.wb-row'), x => ({
        t: (x.querySelector('.wb-t') || {}).value || '', o: (x.querySelector('.wb-o') || {}).value || '',
        y: (x.querySelector('.wb-y') || {}).value || '', d: (x.querySelector('.wb-d') || {}).value || '',
      })).filter(x => String(x.t).trim()); };
    /* a row with something typed but an empty first box would be dropped without a word: stop and say which one */
    const WBN = { edu: T('শিক্ষাগত যোগ্যতা', 'Educational qualifications'), teach: T('পড়ানোর অভিজ্ঞতা', 'Teaching experience'), work: T('কাজের অভিজ্ঞতা', 'Work experience'), certs: T('সনদ, অর্জন ও পুরস্কার', 'Certificates, Achievements & Awards') };
    for (const k of Object.keys(WBN)) { const box = f.querySelector('.wb[data-wb="' + k + '"]'); if (!box) continue;
      const bad = Array.prototype.find.call(box.querySelectorAll('.wb-row'), x => !String((x.querySelector('.wb-t') || {}).value || '').trim() && ['.wb-o', '.wb-y', '.wb-d'].some(q => String((x.querySelector(q) || {}).value || '').trim()));
      if (bad) { if (er) er.textContent = T('“' + WBN[k] + '” অংশের একটি সারিতে প্রথম ঘরটি খালি। সেটি লিখুন, অথবা সারিটি মুছে দিন।', 'In “' + WBN[k] + '”, one row has an empty first box. Fill it in, or remove that row.'); const t1 = bad.querySelector('.wb-t'); if (t1) { t1.scrollIntoView({ block: 'center' }); t1.focus(); } return; } }
    const linesOf = k => String((f.elements[k] && f.elements[k].value) || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, 30);
    const g = k => String((f.elements[k] && f.elements[k].value) || '').trim();
    const ye = PX.ytCheck ? PX.ytCheck(g('video')) : ''; if (ye) { if (er) er.textContent = ye; return; }
    const social = {}; let socBad = '';
    SOC.forEach(x => { const v = g('soc_' + x[0]); if (v) { if (socOk(x[3], v)) social[x[0]] = v; else if (!socBad) socBad = x[1]; } });
    if (socBad) { if (er) er.textContent = T(socBad + '-এর লিংকটি ঠিক নয়। ওই সাইটেরই পুরো লিংক দিন, অথবা ঘরটি খালি রাখুন।', 'The ' + socBad + ' link is not valid. Paste the full link from that site, or leave the box empty.'); return; }
    const data = { tagline: g('tagline'), social, edu: rowsOf('edu'), teach: rowsOf('teach'), work: rowsOf('work'), certs: rowsOf('certs'),
      special: linesOf('special'), co: linesOf('co'), interests: linesOf('interests'), hobbies: linesOf('hobbies') };
    if (btn) btn.disabled = true;
    /* the intro video and the bio live with the application, so they are saved the usual way alongside this */
    const [rw, rp] = await Promise.all([
      api('/api/teacher', { op: 'web', data }),
      api('/api/teacher', { op: 'profile', data: { video: g('video'), bio: g('bio') } }),
    ]);
    if (btn) btn.disabled = false;
    if (rw.status === 200 && rw.j && rw.j.ok) {
      S.data = null;
      OK(T('আপনার ওয়েব প্রোফাইল সেভ হয়েছে — এখনই পাবলিক প্রোফাইলে দেখাবে।', 'Your web profile is saved — it shows on your public profile now.'), { title: T('প্রোফাইল সেভ হয়েছে', 'Profile saved') });
      const pOk = rp.status === 200 && rp.j && rp.j.ok, pc = rp.j && rp.j.code;
      /* the page is drawn again right after a save, so this message is kept in NOTE and drawn with the form */
      const pMsg = pOk ? '' : pc === 'BAD_VIDEO' ? T('বাকি সব সেভ হয়েছে, কিন্তু ইন্ট্রো ভিডিওর লিংকটি নেওয়া যায়নি। youtube.com বা youtu.be-র পুরো লিংক দিন।', 'Everything else was saved, but the intro video link was not accepted. Paste the full youtube.com or youtu.be link.')
        : pc === 'BAD_BIO' ? T('বাকি সব সেভ হয়েছে, কিন্তু বায়ো সেভ হয়নি: অন্তত ১০ অক্ষর লিখুন।', 'Everything else was saved, but the bio was not: write at least 10 characters.')
        : T('বাকি সব সেভ হয়েছে, কিন্তু ভিডিও ও বায়ো সেভ করা যায়নি। আবার “সংরক্ষণ করুন” চাপুন।', 'Everything else was saved, but the video and bio could not be. Press Save again.');
      NOTE.web = pMsg; NOTE.ob = '';
      if (PX.refresh) PX.refresh();
    } else { const c = rw.j && rw.j.code; if (er) er.textContent = c === 'BAD_SOCIAL' ? T('একটি সোশ্যাল লিংক ঠিক নয়। সেই সাইটেরই পুরো লিংক দিন।', 'A social link is not valid. Paste the full link from that site.') : c === 'BAD_DATA' ? T('তথ্য ঠিকভাবে পূরণ করুন (HTML বা বিশেষ চিহ্ন বাদ দিন)।', 'Please check the fields (no HTML or odd characters).') : c === 'CONFLICT' ? T('এটি এর মধ্যে বদলে গেছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।', 'This changed in the meantime. Refresh and try again.') : T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'); }
  });

  /* Mentor's Content: save the private Drive links */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-profile/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tlct]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlcte]'), btn = f.querySelector('button[type=submit]'); if (er) er.textContent = '';
    const g = k => String((f.elements[k] && f.elements[k].value) || '').trim();
    const courses = Array.prototype.filter.call(f.elements, el => el.name && el.name.indexOf('c_') === 0).map(el => ({ cid: el.name.slice(2), url: String(el.value || '').trim() }));
    if (btn) btn.disabled = true;
    const r = await api('/api/teacher', { op: 'content', data: { intro: g('intro'), courses } });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('মেন্টর্স কন্টেন্ট সংরক্ষিত হয়েছে।', 'Mentor’s Content saved.')); NOTE.ob = ''; S.data = null; if (PX.refresh) PX.refresh(); }
    else if (er) { const c = r.j && r.j.code; er.textContent = c === 'BAD_LINK' ? T('শুধু গুগল ড্রাইভের লিংক দিন (https://drive.google.com/… বা https://docs.google.com/…)।', 'Please paste a Google Drive link only (https://drive.google.com/… or https://docs.google.com/…).') : c === 'CONFLICT' ? T('এটি এর মধ্যে বদলে গেছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।', 'This changed in the meantime. Refresh and try again.') : T('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'); }
  });
  /* a link in the guide that opens a particular profile tab */
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('[data-onb-tab]'); if (!a) return; PX.S.tab = PX.S.tab || {}; PX.S.tab.tprof = a.dataset.onbTab; }, true);
  /* typing in the Web profile: until Save is pressed nothing is stored, so say so beside the Save button */
  const webDirty = () => { const f = document.querySelector('form[data-tlweb]'); return !!(f && f.__dirty); };
  const markWeb = e => { const f = e.target.closest && e.target.closest('form[data-tlweb]'); if (!f) return; f.__dirty = true; const u = f.querySelector('[data-tlwebu]'); if (u) u.hidden = false; };
  document.addEventListener('input', markWeb, true); document.addEventListener('change', markWeb, true);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('form[data-tlweb] [data-tl=wbadd], form[data-tlweb] [data-tl=wbdel]')) markWeb(e); }, true);
  /* "Fix this" beside a missing item: open the right tab and put the cursor in the box */
  const obGo = k => { const at = OB_AT[k]; if (!at) return; PX.S.tab = PX.S.tab || {};
    const jump = () => { const el = document.querySelector('.tprof ' + at[1].split(', ').join(', .tprof ')); if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); try { el.focus({ preventScroll: true }); } catch (x) {} const box = el.closest('.fld, .wb') || el; box.classList.add('ob-need'); setTimeout(() => box.classList.remove('ob-need'), 4000); };
    if ((PX.S.tab.tprof || 'web') !== at[0]) { if (webDirty() && !confirmLeave()) return; PX.S.tab.tprof = at[0]; if (PX.refresh) PX.refresh(); setTimeout(jump, 80); } else jump(); };
  /* leaving the Web profile tab with unsaved typing would lose it: the note by the Save button is shown and the mentor stays */
  const confirmLeave = () => { const f = document.querySelector('form[data-tlweb]'), u = f && f.querySelector('[data-tlwebu]'); if (u) { u.hidden = false; u.scrollIntoView({ block: 'center', behavior: 'smooth' }); u.classList.add('ob-flash'); setTimeout(() => u.classList.remove('ob-flash'), 2500); } return false; };
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-tl="obfix"]'); if (!b) return; e.preventDefault(); obGo(b.dataset.k); });
  /* the Submit step: the server checks that everything is really there */
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-tl="onsubmit"]'); if (!b || !(A.user && A.role === 'teacher')) return;
    e.preventDefault(); const er = document.querySelector('[data-tlobe]'); if (er) er.textContent = ''; NOTE.ob = '';
    if (webDirty()) { if (er) er.textContent = T('আপনি ওয়েব প্রোফাইলে যা লিখেছেন তা এখনো সেভ হয়নি। আগে ওপরের “সংরক্ষণ করুন” চাপুন, তারপর “জমা দিন”।', 'What you typed in the Web profile is not saved yet. Press Save above first, then Submit.'); confirmLeave(); return; }
    b.disabled = true;
    const r = await api('/api/teacher', { op: 'onsubmit' });
    b.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('জমা হয়েছে। এখন নতুন কোর্স ও সেকশন যোগ করতে পারবেন।', 'Submitted. You can now create courses and add sections.'), { title: T('প্রস্তুত', 'Ready') }); NOTE.ob = ''; S.data = null; if (PX.refresh) PX.refresh(); }
    else if (r.j && r.j.code === 'INCOMPLETE') {
      /* show the server's own list: tick what is there, mark what is not, and name the missing items */
      const ch = r.j.checks || (OB() || {}).checks || {}; if (S.data && S.data.onboard) S.data.onboard.checks = ch;
      const miss = obMissing({ checks: ch }).map(x => x[1]);
      const msg = T('এখনো বাকি: ', 'Still missing: ') + miss.join(' · ') + T('। প্রতিটির পাশের “এটি ঠিক করুন” চাপুন। ঘরে লেখা থাকলেও সেই অংশের “সংরক্ষণ করুন” না চাপলে তা জমা হয় না।', '. Press “Fix this” beside each one. Even if a box looks filled, it does not count until you press Save in that section.');
      NOTE.ob = msg; if (PX.refresh) PX.refresh();
    }
    else if (er) er.textContent = T('জমা দেওয়া যায়নি। আবার চেষ্টা করুন।', 'Could not submit. Please try again.');
  });

  /* publish a course notice (teacher's own course) */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-notices/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tln]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlne]'), btn = f.querySelector('button[type=submit]');
    const data = { cid: f.elements.cid && f.elements.cid.value, title: (f.elements.title && f.elements.title.value || '').trim(), body: (f.elements.body && f.elements.body.value || '').trim() };
    if (!data.title || !data.body) { if (er) er.textContent = T('শিরোনাম ও বার্তা দিন।', 'Enter a title and a message.'); return; }
    if (btn) btn.disabled = true;
    const nf = f.elements.file && f.elements.file.files && f.elements.file.files[0];
    if (nf) {   /* upload the attachment first; the notice then carries it */
      const u = PX.room ? await PX.room.upload(data.cid, nf, 'file') : { ok: false, msg: T('ফাইল আপলোড করা যাচ্ছে না।', 'File upload is not available.') };
      if (!u.ok) { if (btn) btn.disabled = false; if (er) er.textContent = u.msg; return; }
      data.file = u.file;
    }
    const r = await api('/api/teacher', { op: 'notice', data });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('নোটিশ প্রকাশিত হয়েছে।', 'Notice published.')); S.data = null; PX.refresh(); }
    else { const c = r.j && r.j.code; if (er) er.textContent = c === 'BAD_SCOPE' ? T('শুধু নিজের কোর্সে নোটিশ দিতে পারবেন।', 'You can only post to your own course.') : c === 'BAD_DATA' ? T('তথ্য ঠিকভাবে পূরণ করুন।', 'Please check the fields.') : T('প্রকাশ করা যায়নি। আবার চেষ্টা করুন।', 'Could not publish. Please try again.'); }
  });

  /* save the teacher's intro video + bio (their public profile) */
  document.addEventListener('submit', async e => {
    const f = e.target.closest && e.target.closest('form[data-tlsc]'); if (!f) return;
    e.preventDefault();
    const A = window.CHAUTH, u = (A && A.user) || {}, er = f.querySelector('[data-tlsce]'), btn = f.querySelector('button[type=submit]');
    const gname = (f.elements.gname.value || '').trim(), gphone = (f.elements.gphone.value || '').trim();
    if (gphone && !/^01[3-9]\d{8}$/.test(gphone) && !/^\+\d{6,15}$/.test(gphone)) { if (er) er.textContent = T('নম্বরটি ঠিক নয় (যেমন 01XXXXXXXXX)।', 'The number is not valid (e.g. 01XXXXXXXXX).'); return; }
    if (btn) btn.disabled = true;
    const res = A && A.saveProfile ? await A.saveProfile(u.name || '', u.phone || '', { guardianName: gname, guardianPhone: gphone }) : { ok: false };
    if (btn) btn.disabled = false;
    if (res.ok && res.guardianSaved !== false) { profEdit = false; OK(T('সেকেন্ডারি কন্ট্যাক্ট সেভ হয়েছে।', 'Secondary contact saved.')); if (PX.refresh) PX.refresh(); }
    else if (er) er.textContent = T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.');
  });
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-profile/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tlp]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlpe]'), btn = f.querySelector('button[type=submit]');
    const video = (f.elements.video.value || '').trim(), bio = (f.elements.bio.value || '').trim();
    const name = (f.elements.name && f.elements.name.value || '').trim(), phone = (f.elements.phone && f.elements.phone.value || '').trim();
    if (video && !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(video)) { if (er) er.textContent = T('সঠিক ইউটিউব লিংক দিন (youtube.com বা youtu.be)', 'Enter a valid YouTube link (youtube.com or youtu.be)'); return; }
    if (f.elements.name) {
      if (name.length < 2) { if (er) er.textContent = T('নাম দিন।', 'Enter your name.'); return; }
      if (!phone) { if (er) er.textContent = T('মোবাইল নম্বর দিন — এটি বাধ্যতামূলক।', 'Enter your mobile number — it is required.'); return; }
    }
    if (btn) btn.disabled = true;
    /* the account's own name + phone first (they live on the profile row, not on the application) */
    if (f.elements.name && A.saveProfile) {
      const pr = await A.saveProfile(name, phone);
      if (!pr.ok) { if (btn) btn.disabled = false; if (er) er.textContent = pr.code === 'BAD_PHONE' ? T('মোবাইল নম্বরটি ঠিক নয় (যেমন 01XXXXXXXXX)।', 'Invalid mobile number (e.g. 01XXXXXXXXX).') : T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'); return; }
    }
    const r = await api('/api/teacher', { op: 'profile', data: { video, bio } });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) profEdit = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('প্রোফাইল হালনাগাদ হয়েছে। পাবলিক পেজে এক মিনিটের মধ্যে দেখাবে।', 'Profile updated. It shows on your public page within a minute.')); S.data = null; PX.refresh(); }
    else if (er) er.textContent = r.status === 404 ? T('আপনার অনুমোদিত মেন্টর আবেদন পাওয়া যায়নি।', 'No approved mentor application was found.') : r.status === 400 ? T('তথ্য ঠিকভাবে পূরণ করুন।', 'Please check the fields.') : r.status === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.');
  });

  /* create a coupon for the teacher's own course (saved pending until an admin approves it) */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-coupons/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tlc]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlce]'), btn = f.querySelector('button[type=submit]');
    const data = { code: f.elements.code.value, type: f.elements.type.value, v: +f.elements.v.value, scope: f.elements.scope.value, limit: +f.elements.limit.value, expiry: f.elements.expiry.value };
    if (btn) btn.disabled = true;
    const r = await api('/api/teacher', { op: 'coupon', data });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('কুপন তৈরি হয়েছে — অ্যাডমিন অনুমোদনের অপেক্ষায়।', 'Coupon created — awaiting admin approval.')); S.data = null; PX.refresh(); }
    else { const c = r.j && r.j.code; if (er) er.textContent = c === 'CODE_EXISTS' ? T('এই কোড আগে থেকেই আছে।', 'This code already exists.') : c === 'BAD_SCOPE' ? T('শুধু নিজের কোর্সে কুপন দিতে পারবেন।', 'You can only make a coupon for your own course.') : c === 'BAD_CODE' ? T('কোডে শুধু ইংরেজি অক্ষর/সংখ্যা দিন (২–৩০)।', 'Code: English letters/numbers only (2–30).') : c === 'BAD_VALUE' ? T('ছাড়ের পরিমাণ ঠিক নয় (শতকরা হলে ১–১০০)।', 'Invalid value (1–100 for percent).') : c === 'BAD_EXPIRY' ? T('মেয়াদ আজকের পরের তারিখ দিন।', 'Expiry must be a future date.') : T('তৈরি করা যায়নি। আবার চেষ্টা করুন।', 'Could not create. Please try again.'); }
  });

  /* save the teacher's payout account (bank / mobile wallet) to the database */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-earnings/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tlpa]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlpae]'), btn = f.querySelector('button[type=submit]');
    const g = k => (f.elements[k] && f.elements[k].value || '').trim();
    const method = g('method') === 'bank' ? 'bank' : 'mobile';
    if (method === 'bank' && !(g('accName') && g('accNo') && g('bankName'))) { if (er) er.textContent = T('অ্যাকাউন্ট নাম, নম্বর ও ব্যাংকের নাম দিন।', 'Enter account name, number and bank name.'); return; }
    if (method === 'mobile' && !/^01[3-9]\d{8}$/.test(g('walletNo'))) { if (er) er.textContent = T('সঠিক মোবাইল নম্বর দিন (১১ সংখ্যা, 01 দিয়ে শুরু)।', 'Enter a valid mobile number (11 digits, starting 01).'); return; }
    const data = { method, accName: g('accName'), accNo: g('accNo'), bankName: g('bankName'), branch: g('branch'), routing: g('routing'), walletType: g('walletType'), walletNo: g('walletNo') };
    if (btn) btn.disabled = true;
    const r = await api('/api/teacher', { op: 'payout', data });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('পে-আউট অ্যাকাউন্ট সংরক্ষিত হয়েছে।', 'Payout account saved.')); S.data = null; PX.refresh(); }
    else if (er) er.textContent = r.status === 400 ? T('তথ্য ঠিকভাবে পূরণ করুন।', 'Please check the fields.') : r.status === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.');
  });

  /* send a payout request (needs a saved account); an admin approves it with a reference */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher' && /^#t-earnings/.test(location.hash))) return;
    const f = e.target.closest && e.target.closest('form[data-tlpr]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlpre]'), btn = f.querySelector('button[type=submit]');
    const amount = +(f.elements.amount && f.elements.amount.value) || 0;
    if (!(amount > 0)) { if (er) er.textContent = T('সঠিক পরিমাণ দিন।', 'Enter a valid amount.'); return; }
    /* say so before the round trip. The server is still the real gate: it works the ceiling out again
       from the orders and refuses anything above it, whatever the browser sends. */
    const mx = +(f.elements.amount && f.elements.amount.getAttribute('max')) || 0;
    if (mx > 0 && amount > mx) {
      if (er) er.textContent = T('আপনি এখন সর্বোচ্চ ' + mny(mx) + ' তুলতে পারবেন।', 'You can withdraw at most ' + mny(mx) + ' right now.');
      return;
    }
    const data = { amount, note: (f.elements.note && f.elements.note.value) || '' };
    if (btn) btn.disabled = true;
    const r = await api('/api/teacher', { op: 'payoutreq', data });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('পে-আউট রিকোয়েস্ট পাঠানো হয়েছে।', 'Payout request sent.')); S.data = null; PX.refresh(); }
    else { const c = r.j && r.j.code, av = r.j && r.j.available;
      if (er) er.textContent = c === 'NO_ACCOUNT' ? T('আগে পে-আউট অ্যাকাউন্ট সেভ করুন।', 'Save a payout account first.')
        : c === 'BAD_AMOUNT' ? T('সঠিক পরিমাণ দিন।', 'Enter a valid amount.')
        : c === 'OVER_BALANCE' ? T('আপনার বকেয়ার চেয়ে বেশি চাওয়া হয়েছে। এখন সর্বোচ্চ ' + mny(av || 0) + ' চাইতে পারবেন।', 'That is more than your balance. You can request up to ' + mny(av || 0) + ' right now.')
        : c === 'NO_SHARE' ? T('অ্যাডমিন এখনো আয়ের ভাগ (শেয়ার) সেট করেননি, তাই বকেয়া হিসাব করা যাচ্ছে না। সাপোর্টে জানান।', 'The admin has not set the revenue share yet, so your balance cannot be worked out. Please tell Support.')
        : T('পাঠানো যায়নি। আবার চেষ্টা করুন।', 'Could not send. Please try again.'); }
  });

  /* cash out referral bonus to the saved bank/mobile account (a payout request tagged [REF]) */
  document.addEventListener('submit', async e => {
    if (!(A.user && A.role === 'teacher')) return;
    const f = e.target.closest && e.target.closest('form[data-tlrp]'); if (!f) return;
    e.preventDefault();
    const er = f.querySelector('[data-tlrpe]'), btn = f.querySelector('button[type=submit]');
    const amount = +(f.elements.amount && f.elements.amount.value) || 0;
    if (!(amount > 0)) { if (er) er.textContent = T('সঠিক পরিমাণ দিন।', 'Enter a valid amount.'); return; }
    if (btn) btn.disabled = true;
    const r = await api('/api/teacher', { op: 'refpayout', data: { amount, note: (f.elements.note && f.elements.note.value) || '' } });
    if (btn) btn.disabled = false;
    if (r.status === 200 && r.j && r.j.ok) { OK(T('ক্যাশ-আউট রিকোয়েস্ট পাঠানো হয়েছে।', 'Cash-out request sent.')); S.data = null; PX.refresh(); }
    else { const c = r.j && r.j.code; if (er) er.textContent = c === 'NO_ACCOUNT' ? T('আগে পে-আউট অ্যাকাউন্ট সেভ করুন।', 'Save a payout account first.') : c === 'OVER_BALANCE' ? T('ব্যালেন্সের বেশি তোলা যাবে না।', 'Cannot withdraw more than your balance.') : T('পাঠানো যায়নি। আবার চেষ্টা করুন।', 'Could not send. Please try again.'); }
  });

  /* open a support ticket, or reply to one */
  document.addEventListener('submit', async e => {
    if (!(A.user && (A.role === 'teacher' || isPending()) && /^#t-support/.test(location.hash))) return;
    const nf = e.target.closest && e.target.closest('form[data-tlt]'), rf = e.target.closest && e.target.closest('form[data-tltr]');
    if (!nf && !rf) return;
    e.preventDefault();
    if (nf) {
      const er = nf.querySelector('[data-tlte]'), btn = nf.querySelector('button[type=submit]');
      const data = { cat: nf.elements.cat && nf.elements.cat.value, subject: (nf.elements.subject && nf.elements.subject.value || '').trim(), msg: (nf.elements.msg && nf.elements.msg.value || '').trim() };
      if (!data.subject || !data.msg) { if (er) er.textContent = T('বিষয় ও বিস্তারিত দিন।', 'Enter a subject and details.'); return; }
      if (btn) btn.disabled = true;
      const r = await api('/api/teacher', { op: 'ticket', data });
      if (btn) btn.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { OK(T('টিকিট খোলা হয়েছে।', 'Ticket opened.')); S.data = null; PX.refresh(); }
      else if (er) er.textContent = T('টিকিট খোলা যায়নি। আবার চেষ্টা করুন।', 'Could not open the ticket. Please try again.');
    } else {
      const inp = rf.elements.text, text = (inp && inp.value || '').trim(); if (!text) return;
      const btn = rf.querySelector('button[type=submit]'); if (btn) btn.disabled = true;
      const r = await api('/api/teacher', { op: 'ticketreply', id: rf.dataset.id, text });
      if (btn) btn.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { S.data = null; PX.refresh(); }
      else A.notify((r.j && r.j.code) === 'CLOSED' ? T('টিকিটটি সমাধান হয়ে গেছে।', 'This ticket is already closed.') : T('পাঠানো যায়নি। আবার চেষ্টা করুন।', 'Could not send. Please try again.'), true);
    }
  });

  /* a fresh sign-in or sign-out should drop any cached data from the previous account */
  window.addEventListener('chauth', () => { S.data = null; S.err = ''; SCH.loaded = false; SCH.loading = false; SCH.rows = []; SCH.err = ''; SCH.zoom = null; Object.keys(XV).forEach(k => { XV[k].d = null; XV[k].err = ''; XV[k].loading = false; }); });
})();
