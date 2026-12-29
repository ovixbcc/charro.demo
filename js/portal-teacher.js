/* মেন্টর পোর্টাল (ডেমো মেন্টর: তানভীর আহমেদ — t01) */
(function () {
  'use strict';
  const PX = window.PX, { T, n, mny, esc, fd, ic, COURSE, TEACH, TODAY } = PX, DB = PX.DB, UI = PX.ui, L = CH.L, S = PX.sec.t, TID = 't01';
  const bn = o => esc(L(o));
  const mineLive = () => COURSES.filter(c => c.teacher === TID);
  const mineNew = () => DB.newCourses.filter(c => c.tid === TID);
  const dayTxt = days => days.map(d => esc(L(DAYS[d]))).join(', ');

  PX.nav.t = () => [
    { k: 'home', l: T('ড্যাশবোর্ড', 'Dashboard'), i: 'home' },
    { k: 'courses', l: T('আমার কোর্স', 'My courses'), i: 'book', also: ['course', 'class'] },
    { k: 'new', l: T('নতুন কোর্স তৈরি', 'Create course'), i: 'plus', also: ['edit'] },
    { k: 'schedule', l: T('শিডিউল', 'Schedule'), i: 'calendar' },
    { k: 'students', l: T('স্টুডেন্ট', 'Students'), i: 'users' },
    { k: 'notices', l: T('নোটিশ ও রেজাল্ট', 'Notices & results'), i: 'file' },
    { k: 'earnings', l: T('আয়', 'Earnings'), i: 'award' },
    { k: 'coupons', l: T('কুপন ও রেফারেল', 'Coupons & referral'), i: 'users' },
    { k: 'reviews', l: T('রিভিউ', 'Reviews'), i: 'check' },
    { k: 'support', l: T('সাপোর্ট', 'Support'), i: 'phone' },
    { k: 'policies', l: T('পলিসি', 'Policies'), i: 'shield' },
    { k: 'profile', l: T('প্রোফাইল ও ভেরিফিকেশন', 'Profile & verification'), i: 'user' },
  ];

  const rosterOf = () => [...new Set(mineLive().flatMap(c => PX.roster(c.id).map(u => u.id)))].map(id => DB.crm.find(u => u.id === id));
  const nextAll = () => mineLive().flatMap(c => PX.sessions(c.id)).filter(s => s.date >= TODAY && PX.sstate(s) !== 'cancelled').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const altTxt = (r, s0) => { const s = s0 || PX.session(r.sid) || {}, cd = r.curDate || s.date, ct = r.curTime || s.time; return `${T('বর্তমান', 'Current')}: ${fd(cd)} · ${esc(ct || '')} ➜ ${T('বিকল্প ১', 'Alt 1')}: <b>${fd(r.newDate)} · ${esc(r.newTime)}</b>${r.alt2Date ? ` · ${T('বিকল্প ২', 'Alt 2')}: <b>${fd(r.alt2Date)} · ${esc(r.alt2Time || r.newTime)}</b>` : ''}`; };
  PX.altTxt = altTxt;
  S.export = () => PX.exportUI('t');
  S.home = () => {
    const e = PX.teacherEarn(TID), pend = DB.resched.filter(r => r.tid === TID && r.status === 'pending').length, rv = DB.newCourses.filter(c => c.tid === TID && c.status === 'review').length;
    const nx = nextAll().slice(0, 5), tk = DB.tickets.filter(t => t.uid === TID && t.status !== 'closed').length;
    return UI.announcements('teacher') + `<div class="kpis">${UI.kpi(T('লাইভ কোর্স', 'Live courses'), n(mineLive().length))}${UI.kpi(T('মোট স্টুডেন্ট', 'Students'), n(rosterOf().length))}${UI.kpi(T('আপনার আয় (মোট)', 'Your earnings'), mny(e.mine), T('কোম্পানি শেয়ার বাদে', 'after company share'), 'ok')}${UI.kpi(T('পাওনা', 'Payable'), mny(e.due), '', e.due ? 'warn' : '')}</div>` +
      (rv ? `<div class="alert warn">${ic('clock')}<div><b>${T('অ্যাডমিন রিভিউয়ের অপেক্ষায়', 'Awaiting admin review')}</b><p>${T(`${n(rv)}টি নতুন কোর্স অনুমোদনের অপেক্ষায় আছে।`, `${rv} course(s) pending approval.`)}</p></div><a class="btn btn-o btn-sm" href="#t-courses">${T('দেখুন', 'View')}</a></div>` : '') +
      (pend ? `<div class="alert warn">${ic('calendar')}<div><b>${T('শিডিউল পরিবর্তনের অনুরোধ', 'Schedule change requests')}</b><p>${T(`${n(pend)}টি অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায়।`, `${pend} request(s) pending admin approval.`)}</p></div></div>` : '') +
      `<div class="g2">${UI.card(T('আসন্ন ক্লাস', 'Upcoming classes'), nx.map(s => `<div class="row-i"><div><b>${bn(COURSE(s.cid).title)}</b><small>${fd(s.date)} · ${esc(s.time)} · ${esc(L(s.topic))}</small></div><div><button class="btn btn-p btn-sm" data-pa="tjoin" data-sid="${s.id}">${ic('video')} ${T('ক্লাস শুরু', 'Start')}</button> <a class="btn btn-o btn-sm" href="#t-class-${s.id}">${T('ম্যানেজ', 'Manage')}</a></div></div>`).join('') || UI.empty('—'))}${UI.card(T('দ্রুত কাজ', 'Quick actions'), `<div class="qa"><a class="btn btn-p" href="#t-new">${ic('plus')} ${T('নতুন কোর্স তৈরি', 'Create course')}</a><a class="btn btn-o" href="#t-schedule">${T('শিডিউল/ক্লাস ব্লক', 'Schedule / block class')}</a><a class="btn btn-o" href="#t-notices">${T('নোটিশ দিন', 'Post notice')}</a><a class="btn btn-o" href="#t-coupons">${T('কুপন তৈরি', 'Create coupon')}</a></div><p class="soft">${T('খোলা সাপোর্ট টিকিট', 'Open tickets')}: ${n(tk)}</p>`)}</div>`;
  };

  /* ---------- কোর্স তালিকা ---------- */
  S.courses = () => UI.card(T('লাইভ কোর্স', 'Live courses'), PX.exportTop('t', 'mycourses') + `<div class="mc-g">${mineLive().map(c => `<a class="mc" href="#t-course-${c.id}"><b>${bn(c.title)}</b><small>${dayTxt(c.days)} · ${esc(L(c.time))}</small><small>${n(PX.roster(c.id).length)} ${T('জন স্টুডেন্ট', 'students')}</small>${UI.stChip(DB.off[c.id] ? 'off' : 'live')}</a>`).join('')}</div>`, `<a class="btn btn-p btn-sm" href="#t-new">${ic('plus')} ${T('নতুন কোর্স', 'New course')}</a>`) +
    UI.card(T('অনুমোদনের অপেক্ষায় / খসড়া / বাতিল', 'In review / drafts / rejected'), UI.tbl([T('কোর্স', 'Course'), T('তারিখ', 'Date'), T('অবস্থা', 'Status'), ''], mineNew().map(c => [esc(c.title), fd(c.date), UI.stChip(c.status) + (c.reason ? `<small class="soft"> ${esc(c.reason)}</small>` : ''), c.status === 'draft' || c.status === 'rejected' ? `<a class="btn btn-o btn-sm" href="#t-edit-${c.id}">${T('সম্পাদনা', 'Edit')}</a>` : c.status === 'review' ? `<button class="btn btn-o btn-sm danger" data-pa="cwd" data-id="${c.id}">${T('রিকোয়েস্ট প্রত্যাহার', 'Withdraw request')}</button>` : ''])));

  /* ---------- কোর্স ওয়ার্কস্পেস ---------- */
  S.course = cid => {
    const c = COURSE(cid); if (!c || c.teacher !== TID) return UI.card('', UI.empty(T('কোর্স পাওয়া যায়নি', 'Not found')));
    const k = 'tc' + cid, tab = PX.S.tab[k] || 'classes';
    const list = [['classes', T('ক্লাস', 'Classes')], ['students', T('স্টুডেন্ট', 'Students')], ['files', T('ফাইল', 'Files')], ['chat', T('চ্যাট', 'Chat')], ['posts', T('নোটিশ/রেজাল্ট', 'Notices')], ['quiz', T('কুইজ', 'Quizzes')], ['board', T('লিডারবোর্ড', 'Leaderboard')], ['recs', T('রেকর্ডিং', 'Recordings')]];
    let b = '';
    const ss = PX.sessions(cid);
    if (tab === 'classes') b = UI.card(T('ক্লাস তালিকা', 'Classes'), UI.tbl(['#', T('বিষয়', 'Topic'), T('তারিখ', 'Date'), T('অবস্থা', 'Status'), ''], ss.slice(0, 40).map(s => [n(s.n), esc(L(s.topic)), fd(s.date), UI.stChip(PX.sstate(s)), `<a class="btn btn-o btn-sm" href="#t-class-${s.id}">${T('ম্যানেজ', 'Manage')}</a>`])));
    if (tab === 'students') b = UI.card(T('স্টুডেন্ট তালিকা', 'Students'), UI.tbl([T('নাম', 'Name'), T('উপস্থিতি', 'Attendance'), T('পয়েন্ট', 'Points'), T('অভিভাবক', 'Guardian'), ''], PX.roster(cid).map(u => [esc(u.name), n(PX.attPct(cid, u.id)) + '%', n(PX.points(cid, u.id)), `${esc(u.guardian.name)} · ${esc(u.guardian.phone)}`, `<button class="btn btn-o btn-sm" data-pa="msgstu" data-uid="${u.id}">${T('মেসেজ', 'Message')}</button> <button class="btn btn-o btn-sm" data-pa="msgto" data-kind="s" data-id="${u.id}" data-from="t">${ic('mail')} ${T('মেইল / ফাইল', 'Mail / file')}</button>`])));
    if (tab === 'files') b = UI.card(T('ফাইল শেয়ারিং', 'Files'), `<label class="btn btn-o btn-sm upl">${ic('upload')} ${T('ফাইল আপলোড', 'Upload')}<input type="file" data-pc="upfile" data-cid="${cid}" data-role="t" multiple hidden></label>` + UI.tbl([T('ফাইল', 'File'), T('কে', 'By'), T('সাইজ', 'Size'), T('তারিখ', 'Date')], PX.files(cid).map(f => [`${ic('file')} ${esc(f.name)}`, esc(f.by), UI.sizeTxt(f.size), fd(f.date)])));
    if (tab === 'chat') b = UI.card(T('ব্যাচ চ্যাট', 'Batch chat'), PX.chatBox(cid, 't'));
    if (tab === 'posts') b = postForm(cid) + UI.card(T('প্রকাশিত', 'Published'), PX.posts(cid).map(PX.postHtml).join(''));
    if (tab === 'quiz') b = UI.card(T('কুইজ', 'Quizzes'), `<form data-pf="tquiz" data-cid="${cid}" class="fgrid">${UI.fi({ name: 'title', label: T('কুইজের নাম', 'Title'), req: 1, half: 1 })}${UI.fi({ name: 'date', label: T('তারিখ', 'Date'), type: 'date', req: 1, half: 1, val: TODAY })}${UI.fi({ name: 'dur', label: T('সময় (মিনিট)', 'Minutes'), type: 'number', val: 15, half: 1, min: 5 })}<div class="fld"><button class="btn btn-p btn-sm">${T('কুইজ যোগ', 'Add quiz')}</button></div></form>` + UI.tbl([T('কুইজ', 'Quiz'), T('তারিখ', 'Date'), T('জমা', 'Submissions')], PX.quizzesOf(cid).map(q => [esc(q.title), fd(q.date), q.date <= TODAY ? n(PX.roster(cid).length - 1 + (DB.scores[q.id] ? 1 : 0)) : '—'])));
    if (tab === 'board') b = UI.card(T('লিডারবোর্ড', 'Leaderboard'), UI.tbl([T('অবস্থান', 'Rank'), T('নাম', 'Name'), T('পয়েন্ট', 'Points'), ''], PX.board(cid).map((r, i) => [n(i + 1), esc(r.u.name), n(r.p), `<button class="btn btn-o btn-sm" data-pa="bonus" data-cid="${cid}" data-uid="${r.u.id}">+৫ ${T('পয়েন্ট', 'pts')}</button>`])));
    if (tab === 'recs') b = UI.card(T('গুরুত্বপূর্ণ রেকর্ডিং', 'Important recordings'), `<p class="soft">${T('লাইভ ক্লাস রেকর্ড হয় না। শুধু গুরুত্বপূর্ণ অংশের লিংক এখানে যোগ করুন।', 'Live classes are not recorded. Add links for important parts only.')}</p><form data-pf="trec" data-cid="${cid}" class="fgrid">${UI.fi({ name: 'title', label: T('শিরোনাম', 'Title'), req: 1, half: 1 })}${UI.fi({ name: 'dur', label: T('সময়কাল', 'Duration'), half: 1, ph: '৪০ মিনিট' })}<div class="fld"><button class="btn btn-p btn-sm">${T('যোগ করুন', 'Add')}</button></div></form>` + PX.recs(cid).map(r => `<div class="row-i"><div><b>${ic('play')} ${esc(r.title)}</b><small>${esc(r.dur)} · ${fd(r.date)}</small></div></div>`).join(''));
    return `<div class="ch"><div><h2>${bn(c.title)}</h2><p>${dayTxt(c.days)} · ${esc(L(c.time))} · ${n(PX.roster(cid).length)} ${T('জন', 'students')}</p></div></div>` + UI.tabs(k, list, tab) + b;
  };
  function postForm(cid) {
    return UI.card(T('নতুন নোটিশ / রেজাল্ট', 'New notice / result'), `<form data-pf="tpost" data-cid="${cid}" class="fgrid">${UI.fi({ name: 'type', label: T('ধরন', 'Type'), half: 1, opts: [['announcement', T('নোটিশ', 'Notice')], ['result', T('রেজাল্ট', 'Result')]] })}${UI.fi({ name: 'title', label: T('শিরোনাম', 'Title'), req: 1, half: 1 })}${UI.fi({ name: 'body', label: T('বিস্তারিত', 'Body'), rows: 3, req: 1 })}<div class="fld"><label>${T('ফাইল সংযুক্ত করুন', 'Attach files')}</label><input type="file" name="files" multiple></div><div class="fld"><button class="btn btn-p btn-sm">${T('প্রকাশ করুন', 'Publish')}</button></div></form>`);
  }
  S.notices = () => mineLive().map(c => UI.card(bn(c.title), PX.posts(c.id).slice(0, 2).map(PX.postHtml).join('') + `<a class="lnk" href="#t-course-${c.id}" data-pa="goposts" data-cid="${c.id}">${T('নতুন নোটিশ দিন', 'Post new')}</a>`)).join('');

  /* ---------- ক্লাস ম্যানেজ ---------- */
  S.class = sid => {
    const s = PX.session(sid || ''); if (!s) return UI.card('', UI.empty('—'));
    const st = PX.sstate(s), r = PX.roster(s.cid), rq = DB.resched.find(x => x.sid === sid && x.status === 'pending');
    let b = `<a class="lnk back" href="#t-course-${s.cid}">${ic('left')} ${bn(COURSE(s.cid).title)}</a>` + UI.card(esc(L(s.topic)), `<div class="row-i"><div><b>${fd(s.date)} · ${esc(s.time)}</b><small>${esc(L(s.sub))}</small></div><div>${UI.stChip(st)} ${st === 'today' || st === 'upcoming' ? `<button class="btn btn-p btn-sm" data-pa="tjoin" data-sid="${sid}">${ic('video')} ${T('ক্লাস শুরু', 'Start')}</button>` : ''}</div></div>`);
    if (st === 'upcoming' || st === 'today') b += UI.card(T('শিডিউল ও ব্লক', 'Reschedule / block'), (rq ? `<div class="alert warn">${ic('clock')}<div><b>${T('পরিবর্তনের অনুরোধ স্টুডেন্টদের অনুমোদনের অপেক্ষায়', 'Change request awaiting student approval')}</b><p>${altTxt(rq, s)}</p><p>${PX.rqProg ? PX.rqProg(rq) : ''}</p><button class="btn btn-o btn-sm danger" data-pa="rqwd" data-id="${rq.id}">${T('রিকোয়েস্ট প্রত্যাহার', 'Withdraw request')}</button></div></div>` : `<div class="alert info">${ic('calendar')}<div><b>${T('রিশিডিউলের আগে বিকল্প (অল্টারনেটিভ) শিডিউল দিন', 'Give an alternative schedule before rescheduling')}</b><p>${T('বর্তমান ক্লাস: ', 'Current class: ')}<b>${fd(s.date)} · ${esc(s.time)}</b>. ${T('এর জায়গায় কোন তারিখ ও সময়ে ক্লাস নেবেন তা নির্ধারণ করে অনুরোধ পাঠান। ক্লাসের সব স্টুডেন্ট অনুমোদন দিলে তবেই সময় বদলাবে; একজনও না মানলে ক্লাস আগের সময়েই থাকবে। শুধু অ্যাডমিন সরাসরি বদলাতে পারেন।', 'Choose the date and time you will teach instead, then send the request. The class moves only after ALL enrolled students approve; if anyone declines it stays. Only an admin can move it directly.')}</p></div></div><form data-pf="resched" data-sid="${sid}" class="fgrid"><h4 class="sub fld full">${T('অল্টারনেটিভ শিডিউল ১ (আবশ্যক)', 'Alternative schedule 1 (required)')}</h4>${UI.fi({ name: 'newDate', label: T('বিকল্প তারিখ', 'Alternative date'), type: 'date', req: 1, half: 1, val: '' })}${UI.fi({ name: 'newTime', label: T('বিকল্প সময়', 'Alternative time'), half: 1, req: 1, val: s.time })}<h4 class="sub fld full">${T('অল্টারনেটিভ শিডিউল ২ (ঐচ্ছিক, অ্যাডমিনকে বেছে নিতে সুবিধা দেয়)', 'Alternative schedule 2 (optional — gives admin a choice)')}</h4>${UI.fi({ name: 'alt2Date', label: T('২য় বিকল্প তারিখ', '2nd alternative date'), type: 'date', half: 1 })}${UI.fi({ name: 'alt2Time', label: T('২য় বিকল্প সময়', '2nd alternative time'), half: 1 })}${UI.fi({ name: 'reason', label: T('রিশিডিউলের কারণ', 'Reason for rescheduling'), req: 1 })}<div class="fld"><small class="err" id="rs-err" role="alert"></small><button class="btn btn-o btn-sm">${T('অল্টারনেটিভ শিডিউলসহ অনুরোধ পাঠান', 'Send request with alternative schedule')}</button></div></form>`) + `<hr>` + (st === 'cancelled' ? '' : `<button class="btn btn-o btn-sm danger" data-pa="blockcls" data-sid="${sid}">${ic('close')} ${T('এই ক্লাস আগেই বন্ধ/ব্লক করুন', 'Block / cancel this class')}</button>`));
    if (st === 'cancelled') b += UI.card('', `<div class="alert bad">${ic('close')}<div><b>${T('ক্লাসটি বাতিল', 'Class cancelled')}</b></div></div><button class="btn btn-o btn-sm" data-pa="unblockcls" data-sid="${sid}">${T('আবার চালু করুন', 'Restore')}</button>`);
    b += UI.card(T('ক্লাস নোট ও ম্যাটেরিয়াল', 'Notes & materials'), `<label class="btn btn-o btn-sm upl">${ic('upload')} ${T('নোট আপলোড', 'Upload note')}<input type="file" data-pc="upnote" data-sid="${sid}" multiple hidden></label>` + (s.notes.length ? UI.tbl([T('ফাইল', 'File'), T('সাইজ', 'Size')], s.notes.map(f => [`${ic('file')} ${esc(f.name)}`, UI.sizeTxt(f.size)])) : UI.empty('—')));
    if (st === 'done' || st === 'today') b += UI.card(T('উপস্থিতি নিন', 'Mark attendance'), `<form data-pf="att" data-sid="${sid}">${UI.tbl([T('স্টুডেন্ট', 'Student'), T('উপস্থিত', 'Present')], r.map(u => [esc(u.name), `<label class="ck"><input type="checkbox" name="p" value="${u.id}" ${PX.attOf(sid, u.id) ? 'checked' : ''}><span>${T('উপস্থিত', 'Present')}</span></label>`]))}<button class="btn btn-p btn-sm">${T('সংরক্ষণ', 'Save')}</button></form>`);
    const rv = DB.reviews.filter(x => x.sid === sid);
    if (rv.length) b += UI.card(T('এই ক্লাসের রিভিউ', 'Reviews for this class'), reviewRows(rv));
    return b;
  };
  PX.reviewRows = reviewRows;
  function reviewRows(l) {
    const map = Object.fromEntries(PX.ISS());
    return l.map(r => `<div class="row-i"><div><b>★${n(r.overall)} · ${esc(r.name)}</b><small>${fd(r.date)} · ${bn(COURSE(r.cid).title)}</small>${r.issues && r.issues.length ? `<div class="issl">${r.issues.map(i => UI.chip(esc(map[i] || i), 'bad')).join(' ')}</div>` : ''}${r.comment ? `<p>${esc(r.comment)}</p>` : ''}</div></div>`).join('') || UI.empty(T('এখনো রিভিউ নেই', 'No reviews yet'));
  }
  S.reviews = () => {
    const ids = mineLive().map(c => c.id), l = DB.reviews.filter(r => ids.includes(r.cid));
    const avg = l.length ? (l.reduce((a, r) => a + r.overall, 0) / l.length).toFixed(1) : '—';
    return `<div class="kpis">${UI.kpi(T('রিভিউ সংখ্যা', 'Reviews'), n(l.length))}${UI.kpi(T('গড় রেটিং', 'Average'), n(avg))}${UI.kpi(T('নেগেটিভ', 'Negative'), n(l.filter(r => r.overall <= 3).length), '', 'bad')}</div>` + UI.card(T('স্টুডেন্টদের রিভিউ', 'Student reviews'), reviewRows(l));
  };

  S.schedule = () => UI.card(T('ক্লাস ক্যালেন্ডার', 'Class calendar'), PX.calendar(mineLive().map(c => c.id), 't')) + UI.card(T('শিডিউল পরিবর্তনের অনুরোধ', 'Change requests'), UI.tbl([T('ক্লাস', 'Class'), T('বর্তমান ➜ অল্টারনেটিভ শিডিউল', 'Current ➜ Alternative schedule'), T('কারণ', 'Reason'), T('অবস্থা', 'Status')], DB.resched.filter(r => r.tid === TID).map(r => [bn(COURSE(r.cid).title), altTxt(r), esc(r.reason), UI.stChip(r.status) + (PX.rqProg ? PX.rqProg(r) : '')]))) + UI.card(T('বন্ধ করা ক্লাস', 'Blocked classes'), UI.tbl([T('ক্লাস', 'Class'), T('তারিখ', 'Date')], DB.blocked.filter(b => COURSE(b.cid).teacher === TID).map(b => [bn(COURSE(b.cid).title), fd(PX.session(b.sid).date)])));

  S.students = () => UI.card(T('আমার সব স্টুডেন্ট', 'All my students'), PX.exportTop('t', 'mystudents') + UI.tbl([T('নাম', 'Name'), T('জেলা', 'District'), T('কোর্স', 'Courses'), T('অভিভাবক', 'Guardian'), ''], rosterOf().map(u => [esc(u.name), esc(u.district), mineLive().filter(c => u.courses.includes(c.id)).map(c => esc(c.program.toUpperCase())).join(', '), esc(u.guardian.phone), `<button class="btn btn-o btn-sm" data-pa="msgstu" data-uid="${u.id}">${T('মেসেজ', 'Message')}</button> <button class="btn btn-o btn-sm" data-pa="msgto" data-kind="s" data-id="${u.id}" data-from="t">${ic('mail')} ${T('মেইল / ফাইল', 'Mail / file')}</button>`])));

  /* ---------- আয় ---------- */
  S.earnings = () => {
    const e = PX.teacherEarn(TID), cs = mineLive().map(c => c.id), pays = DB.pays.filter(p => cs.includes(p.cid) && p.status === 'confirmed').sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="kpis">${UI.kpi(T('মোট কালেকশন', 'Gross collected'), mny(e.gross))}${UI.kpi(T(`কোম্পানি শেয়ার (${n(e.share)}%)`, `Company share (${e.share}%)`), mny(e.company))}${UI.kpi(T('আপনার শেয়ার', 'Your share'), mny(e.mine), '', 'ok')}${UI.kpi(T('পরিশোধিত', 'Paid out'), mny(e.paid))}${UI.kpi(T('পাওনা', 'Payable'), mny(e.due), '', e.due ? 'warn' : '')}</div>` +
      UI.card(T('কোর্সভিত্তিক আয়', 'Earnings by course'), UI.tbl([T('কোর্স', 'Course'), T('কালেকশন', 'Collected'), T('কোম্পানি', 'Company'), T('আপনি', 'You')], mineLive().map(c => { const g = DB.pays.filter(p => p.cid === c.id && p.status === 'confirmed').reduce((a, p) => a + p.amount, 0), my = Math.round(g * (100 - e.share) / 100); return [bn(c.title), mny(g), mny(g - my), mny(my)]; }))) +
      UI.card(T('পেআউট ইতিহাস', 'Payout history'), PX.exportTop('t', 'myearn') + PX.exportTop('t', 'mypayments') + UI.tbl([T('তারিখ', 'Date'), T('পরিমাণ', 'Amount'), T('ক্যাশ-আউট চার্জ', 'Cash-out charge'), T('আপনি পেয়েছেন', 'Received'), T('মেথড', 'Method')], DB.payouts.filter(p => p.tid === TID).map(p => [fd(p.date), mny(p.amount), mny(p.charge || 0), mny(p.amount - (p.charge || 0)), esc(p.method || p.note)])) + `<p class="soft"><a href="#t-payout">${T('পেআউট মেথড যোগ/বদলান', 'Add or change payout method')}</a></p>`) +
      UI.card(T('সাম্প্রতিক পেমেন্ট', 'Recent payments'), UI.tbl([T('তারিখ', 'Date'), T('স্টুডেন্ট', 'Student'), T('কোর্স', 'Course'), T('পরিমাণ', 'Amount')], pays.slice(0, 12).map(p => [fd(p.date), esc(DB.crm.find(u => u.id === p.sid).name), bn(COURSE(p.cid).title), mny(p.amount)]))) + `<p class="soft">${T('শেয়ারের হার নমুনা মাত্র; চূড়ান্ত হার অ্যাডমিন নির্ধারণ করবে।', 'Share % is a sample; admin sets the final rate.')}</p>`;
  };

  /* ---------- কুপন ও রেফারেল ---------- */
  S.coupons = () => {
    const mine = DB.coupons.filter(c => c.by === TID), r = DB.settings.refT;
    return UI.card(T('নতুন কুপন', 'New coupon'), `<form data-pf="coupon" data-by="${TID}" class="fgrid">${UI.fi({ name: 'code', label: T('কোড', 'Code'), req: 1, half: 1, ph: 'TANVIR20' })}${UI.fi({ name: 'type', label: T('ধরন', 'Type'), half: 1, opts: [['pct', T('শতকরা %', 'Percent')], ['flat', T('ফিক্সড ৳', 'Fixed ৳')]] })}${UI.fi({ name: 'v', label: T('পরিমাণ', 'Value'), type: 'number', req: 1, half: 1, min: 1 })}${UI.fi({ name: 'scope', label: T('প্রযোজ্য', 'Applies to'), half: 1, opts: PX.scopeOpts(TID) })}${UI.fi({ name: 'limit', label: T('সর্বোচ্চ ব্যবহার', 'Max uses'), type: 'number', val: 50, half: 1, min: 1 })}${UI.fi({ name: 'expiry', label: T('মেয়াদ', 'Expiry'), type: 'date', val: '2026-12-31', half: 1 })}<div class="fld"><button class="btn btn-p btn-sm">${T('কুপন তৈরি', 'Create')}</button></div></form>`) +
      UI.card(T('আমার কুপন', 'My coupons'), couponTbl(mine)) +
      UI.card(T('মেন্টর রেফারেল', 'Mentor referral'), `<p>${T(`অন্য মেন্টরকে রেফার করলে অনুমোদনের পর পাবেন ${r.type === 'pct' ? n(r.v) + '%' : mny(r.v)} বোনাস। কোড: `, 'Bonus per approved mentor: ')}<b>TANVIR-T9</b></p>` + UI.tbl([T('নাম', 'Name'), T('তারিখ', 'Date'), T('অবস্থা', 'Status'), T('বোনাস', 'Bonus')], DB.refT.map(x => [esc(x.name), fd(x.date), x.status === 'approved' ? UI.chip(T('অনুমোদিত', 'Approved'), 'ok') : UI.chip(T('আবেদন করেছে', 'Applied'), 'warn'), mny(x.bonus)])));
  };
  function couponTbl(l, showBy) {
    const byL = c => { if (c.by === 'admin') return T('অ্যাডমিন', 'Admin'); const t = TEACH(c.by); return esc(t ? L(t.n) : c.by); };
    return UI.tbl([T('কোড', 'Code'), T('ছাড়', 'Off'), T('প্রযোজ্য', 'Applies to')].concat(showBy ? [T('কে বানিয়েছেন', 'Created by')] : [], [T('ব্যবহার', 'Used'), T('মেয়াদ', 'Expiry'), T('অবস্থা', 'Status'), '']), l.map(c => [`<b>${esc(c.code)}</b>`, c.type === 'pct' ? n(c.v) + '%' : mny(c.v), esc(PX.scopeLabel(c.scope))].concat(showBy ? [byL(c)] : [], [`${n(c.uses)}/${n(c.limit)}`, fd(c.expiry), c.active ? UI.chip(T('চালু', 'Active'), 'ok') : UI.chip(T('বন্ধ', 'Off')), `<button class="btn btn-o btn-sm" data-pa="cptoggle" data-code="${esc(c.code)}">${c.active ? T('বন্ধ করুন', 'Disable') : T('চালু করুন', 'Enable')}</button>`])));
  }
  PX.couponTbl = couponTbl;

  S.support = () => PX.ticketUI(TID, 't');
  S.policies = () => PX.policyUI('teacher');
  S.profile = () => {
    const t = TEACH(TID), ap = DB.apps.find(a => a.id === 'ap3');
    return UI.card(T('আমার প্রোফাইল', 'My profile'), `<div class="prof">${CH.avatar(t, 72)}<div><h3>${esc(t.n.bn)}</h3><p>${esc(L(t.inst))} · ${esc(L(t.dept))}</p><p>${UI.chip(T('আইডি ভেরিফাইড', 'ID verified'), 'ok')} ${UI.chip(T('ডকুমেন্ট ভেরিফাইড', 'Docs verified'), 'ok')} ${UI.chip(T('অ্যাডমিন অনুমোদিত', 'Admin approved'), 'ok')}</p></div></div>`) +
      UI.card(T('ডকুমেন্ট', 'Documents'), UI.tbl([T('ডকুমেন্ট', 'Document'), T('ফাইল', 'File'), T('অবস্থা', 'Status')], ap.docs.map(d => [esc(d[0]), `${ic('file')} ${esc(d[1])}`, UI.chip(T('যাচাইকৃত', 'Verified'), 'ok')])) + `<label class="btn btn-o btn-sm upl">${ic('upload')} ${T('নতুন ডকুমেন্ট', 'Upload')}<input type="file" data-pc="tdoc" hidden></label>`) +
      UI.card(T('মেন্টর হওয়ার ধাপ', 'Onboarding steps'), `<ol class="steps">${[T('আবেদন ও ডকুমেন্ট জমা', 'Apply with documents'), T('অ্যাডমিন যাচাই ও অনুমোদন', 'Admin review & approval'), T('কোর্স তৈরি ও অনুমোদন', 'Create & approve courses'), T('কোর্স লাইভ ও ক্লাস শুরু', 'Go live')].map(x => `<li>${UI.chip('✓', 'ok')} ${x}</li>`).join('')}</ol>`);
  };

  /* ---------- কোর্স তৈরি/সম্পাদনা ফর্ম ---------- */
  const TEN = [[0, () => T('একবারে (পুরো কোর্স)', 'One-time (full course)')], [1, () => T('প্রতি ১ মাসে', 'Every 1 month')], [3, () => T('প্রতি ৩ মাসে', 'Every 3 months')], [6, () => T('প্রতি ৬ মাসে', 'Every 6 months')], [12, () => T('প্রতি ১২ মাসে', 'Every 12 months')]];
  /* ---------- per-day class times: tick a day, then pick that day's time ---------- */
  PX.daySlots = c => {
    const old = PX.t12to24(c.time), sl = c.slots || {};
    const rows = Object.keys(DAYS).map(d => { const on = (c.days || []).includes(d), v = sl[d] || (on ? old : '');
      const v2 = (c.slots2 || {})[d] || '';
      return `<div class="dslot${on ? ' on' : ''}"><label class="ck"><input type="checkbox" name="days" value="${d}" ${on ? 'checked' : ''}><span>${esc(L(DAYS[d]))}</span></label><select name="slot_${d}" aria-label="${esc(L(DAYS[d]))} ${T('সময়', 'time')}"><option value="">${T('— সময় —', '— time —')}</option>${PX.timeSlots().map(x => `<option value="${x[0]}"${x[0] === v ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select>
        <select name="slot2_${d}" class="dslot2" aria-label="${esc(L(DAYS[d]))} ${T('দ্বিতীয় ক্লাসের সময়', 'second class time')}"><option value="">${T('+ ওই দিনে ২য় ক্লাস (ঐচ্ছিক)', '+ 2nd class that day (optional)')}</option>${PX.timeSlots().map(x => `<option value="${x[0]}"${x[0] === v2 ? ' selected' : ''}>${esc(x[1])}</option>`).join('')}</select></div>`; }).join('');
    const du = Number(c.dur) || 60;
    return `<fieldset class="fld full dslots"><legend>${T('ক্লাসের দিন ও সময়', 'Class days & time')} <b class="rq">*</b></legend><p class="soft">${T('যে দিনে ক্লাস নেবেন তাতে টিক দিন, তারপর ওই দিনের সময় বাছুন। প্রতি দিনের সময় আলাদা হতে পারে।', 'Tick each class day, then pick that day\'s time. Every day can have its own time.')} ${T('একই দিনে দুটি ক্লাস চাইলে ২য় ক্লাসের সময়ও দিন: প্রথম ক্লাস শেষ হওয়ার অন্তত ৩০ মিনিট পরে হতে হবে।', 'For two classes on the same day, also pick the 2nd class time: it must start at least 30 minutes after the first class ends.')}</p>${rows}</fieldset>
      ${UI.fi({ name: 'dur', label: T('প্রতি ক্লাস কত সময়ের', 'Class length'), half: 1, val: String(du), opts: [30, 45, 60, 75, 90, 120, 150, 180].map(m => [String(m), m + ' ' + T('মিনিট', 'min')]) })}`;
  };
  /* read the ticked days + their times from the submitted form data. { slots, days, time, err } */
  PX.slotsOf = d => {
    const days = [].concat(d.days || []), slots = {}, slots2 = {}, dur = Math.min(300, Math.max(15, Math.round(+d.dur || 60)));
    const mn = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '')); return m ? +m[1] * 60 + +m[2] : null; };
    for (const k of days) {
      const v = d['slot_' + k]; if (!v) return { err: T('প্রতিটি টিক দেওয়া দিনের জন্য সময় বাছুন', 'Pick a time for every ticked day') }; slots[k] = v;
      const v2 = d['slot2_' + k];
      if (v2) { if (mn(v2) < mn(v) + dur + 30 || mn(v2) + dur > 1440) return { err: T('২য় ক্লাস প্রথম ক্লাস শেষ হওয়ার অন্তত ৩০ মিনিট পরে শুরু হতে হবে (এবং একই দিনে শেষ হতে হবে)', 'The 2nd class must start at least 30 minutes after the 1st class ends (and finish the same day)') }; slots2[k] = v2; }
    }
    const first = days.length ? slots[days[0]] : '';
    return { slots, slots2: Object.keys(slots2).length ? slots2 : undefined, days, time: PX.t24to12(first) || first, dur };
  };
  PX.courseForm = (c, admin) => {
    c = c || { program: 'ssc', subject: 'math', kind: 'regular', medium: 'bangla', weeks: 12, cpw: 2, days: [], time: '', formats: ['group'], plans: {}, tid: TID, title: '', desc: '', video: '' };
    const pl = (f, m) => (c.plans[f] || []).find(x => x.m === m) || null;
    const cur = (c.formats && c.formats[0]) || 'group';
    const topicsText = (c.topics || []).map(x => x.t + (x.subs && x.subs.length ? ' : ' + x.subs.join(', ') : '')).join('\n');
    const fmt = f => `<div class="pf" data-f="${f}"${f === cur ? '' : ' hidden'}><h4 class="sub">${esc(L(ctype(f)))} — ${T('মূল্য', 'pricing')}</h4><p class="soft">${T('যে মেয়াদ চালু রাখতে চান তাতে টিক দিন। স্টুডেন্ট এনরোলের সময় এগুলো থেকে বেছে নেবে। “প্রথম পেমেন্ট” ঘরে প্রথম মাসের আলাদা দাম দিতে পারেন।', 'Tick the tenures to offer. Students choose at enrollment. Use “first payment” for a different first-period price.')}</p>${UI.tbl([T('চালু', 'On'), T('মেয়াদ', 'Tenure'), T('আসল দাম ৳', 'Actual ৳'), T('ছাড়ের দাম ৳', 'Discounted ৳'), T('প্রথম পেমেন্ট ৳ (ঐচ্ছিক)', 'First payment ৳ (optional)')], TEN.map(([m, lb]) => { const p = pl(f, m), k = `p_${f}_${m}`; return [`<input type="checkbox" name="${k}_on" ${p ? 'checked' : ''}>`, lb(), `<input type="number" min="0" name="${k}_a" value="${p ? p.actual : ''}">`, `<input type="number" min="0" name="${k}_d" value="${p ? p.disc : ''}">`, m ? `<input type="number" min="0" name="${k}_f" value="${p && p.first != null ? p.first : ''}">` : '—']; }))}</div>`;
    /* a program/subject select. There is no free-text "Other" box any more: the teacher picks from the list the admin
       manages. A course saved earlier with its own typed name keeps it (shown as its own entry, carried in a hidden field). */
    const selOther = (name, label, opts, val, otherVal) => {
      const list = opts.filter(x => x[0] !== 'other'), keep = val === 'other';
      const opt = x => `<option value="${x[0]}"${String(x[0]) === String(val) ? ' selected' : ''}>${esc(x[1])}</option>`;
      /* an entry may carry a third value, a group name: the list then shows one heading per group (subjects: Academic / Skills) */
      const grouped = list.some(x => x[2]), heads = [];
      list.forEach(x => { if (x[2] && heads.indexOf(x[2]) < 0) heads.push(x[2]); });
      const body = grouped ? heads.map(h => `<optgroup label="${esc(h)}">${list.filter(x => x[2] === h).map(opt).join('')}</optgroup>`).join('') + list.filter(x => !x[2]).map(opt).join('') : list.map(opt).join('');
      return `<div class="fld half"><label for="pf-${name}">${label}</label>
        <select id="pf-${name}" name="${name}">${body}${keep ? `<option value="other" selected>${esc(otherVal || T('অন্যান্য', 'Other'))}</option>` : ''}</select>
        ${keep ? `<input type="hidden" name="${name}_other" value="${esc(otherVal || T('অন্যান্য', 'Other'))}">` : ''}</div>`;
    };
    return `<form data-pf="newcourse" data-id="${c.id || ''}" data-admin="${admin ? 1 : ''}" class="fgrid">
      ${admin ? UI.fi({ name: 'tid', label: T('মেন্টর', 'Mentor'), half: 1, req: 1, opts: TEACHERS.map(t => [t.id, t.n.bn]), val: c.tid }) : ''}
      <fieldset class="fld cks"><legend>${T('ক্লাসের ধরন — আগে বেছে নিন', 'Class type — choose first')} <b class="rq">*</b></legend><div class="ck-g">${CTYPES.filter(x => x.on || x.id === cur).map(x => `<label class="ck"><input type="radio" name="formats" value="${x.id}" ${x.id === cur ? 'checked' : ''} data-pc="ctsel"><span>${esc(L(x))}${x.seats > 1 ? ' (' + T('সর্বোচ্চ ', 'max ') + n(x.seats) + ')' : ''}</span></label>`).join('')}</div><small class="soft">${T('একটি কোর্স একটিমাত্র ধরনের হয়। নিচে শুধু বেছে নেওয়া ধরনের মূল্য বসাবেন; অন্য ধরনের জন্য আলাদা কোর্স বানান।', 'A course has exactly one class type. You price only the chosen type below; create a separate course for another type.')}</small></fieldset>
      ${UI.fi({ name: 'title', label: T('কোর্সের নাম', 'Course title'), req: 1, val: c.title, half: !admin })}
      ${selOther('program', T('প্রোগ্রাম', 'Program'), PROGRAMS.filter(p => !p.hidden || p.id === c.program).map(p => [p.id, L(p)]), c.program, c.programOther)}
      ${selOther('subject', T('বিষয়', 'Subject'), SUBJECTS.filter(s => !s.hidden || s.id === c.subject).map(s => [s.id, L(s), s.id === 'other' ? '' : (s.grp === 'skill' ? T('স্কিল', 'Skills') : T('একাডেমিক', 'Academic'))]), c.subject, c.subjectOther)}
      ${[0, 1].map(i => { const cur = (c.subjectsMore || [])[i] || '';
        return `<div class="fld half"><label for="cf-subject${i + 2}">${i ? T('তৃতীয় বিষয় (ঐচ্ছিক)', 'Third subject (optional)') : T('দ্বিতীয় বিষয় (ঐচ্ছিক)', 'Second subject (optional)')}</label><select id="cf-subject${i + 2}" name="subject${i + 2}"><option value="">${T('— নেই —', '— None —')}</option>${SUBJECTS.filter(s => s.id !== 'other' && (!s.hidden || s.id === cur)).map(s => `<option value="${esc(s.id)}"${s.id === cur ? ' selected' : ''}>${esc(L(s))}</option>`).join('')}</select>${i ? `<small class="hint">${T('কোর্সে একাধিক বিষয় পড়ালে এখানে বেছে নিন। মোট ৩টি পর্যন্ত।', 'Pick here when the course covers more than one subject. Up to 3 in all.')}</small>` : ''}</div>`; }).join('')}
      ${UI.fi({ name: 'kind', label: T('কোর্স ফোকাস', 'Course focus'), half: 1, opts: [['regular', T('রেগুলার', 'Regular')], ['crash', T('ক্র্যাশ কোর্স', 'Crash course')]], val: c.kind })}
      ${UI.fi({ name: 'medium', label: T('ভার্সন / মাধ্যম', 'Version / medium'), half: 1, opts: [['bangla', T('বাংলা ভার্সন', 'Bangla version')], ['english', T('ইংলিশ ভার্সন', 'English version')], ['em', T('ইংলিশ মিডিয়াম', 'English medium')]], val: c.medium || 'bangla' })}
      ${UI.fi({ name: 'weeks', label: T('মোট সপ্তাহ', 'Total weeks'), type: 'number', min: 1, half: 1, req: 1, val: c.weeks })}
      ${UI.fi({ name: 'cpw', label: T('সপ্তাহে ক্লাস', 'Classes / week'), type: 'number', min: 1, half: 1, req: 1, val: c.cpw })}
      ${UI.fi({ name: 'start', label: T('শুরুর তারিখ', 'Start date'), type: 'date', half: 1, req: 1, val: c.start || '' })}
      ${PX.daySlots(c)}

      <div class="fld full"><label for="pf-desc">${T('কোর্সের বিবরণ', 'Course description')}<b class="rq"> *</b></label>
        <div class="rt-bar"><small class="rt-wc" data-wc></small></div>
        <textarea id="pf-desc" name="desc" rows="8" data-rtdesc placeholder="${T('কোর্সে কী শেখানো হবে, কাদের জন্য, কীভাবে ক্লাস হবে — ৫০ থেকে ২৫০ শব্দে লিখুন।', 'What the course teaches, who it is for, how classes run — in 50 to 250 words.')}">${esc(c.desc || '')}</textarea>
        <small class="hint">${T('৫০ থেকে ২৫০ শব্দ, সাধারণ লেখা। বিস্তারিত সিলেবাস নিচে টপিকে দিন।', '50 to 250 words, plain text. Put the detailed syllabus in the topics below.')}</small></div>
      ${PX.ccBuilder(c.topics)}
      ${PX.thumbField(c.thumb, T('কোর্সের থাম্বনেল', 'Course thumbnail') + '<b class="rq"> *</b>')}
      ${PX.ytField(c.video, T('পরিচিতি ভিডিও (ইউটিউব লিংক)', 'Intro video (YouTube link)'), 'video', true)}
      <div class="fld full pf-free"><label class="ck"><input type="checkbox" name="free" value="1"${c.free ? ' checked' : ''}> <b>${T('ফ্রি কোর্স', 'Free course')}</b></label>
        <p class="alert info pf-free-note">${T('টিক দেওয়া থাকলে কোর্সটি ফ্রি: নিচে দাম লেখা থাকলেও তা কাজ করবে না।', 'While ticked, the course is free: any price typed below is not used.')}</p></div>
      <div class="fld full" id="pf-blocks">${CTYPES.filter(x => x.on || x.id === cur).map(x => fmt(x.id)).join('')}</div>
      ${admin ? UI.fi({ name: 'status', label: T('অবস্থা', 'Status'), half: 1, opts: [['live', T('সরাসরি লাইভ', 'Go live')], ['draft', T('খসড়া', 'Draft')]] }) : UI.fi({ name: 'status', label: T('এখন কী করবেন?', 'Action'), half: 1, opts: [['review', T('অ্যাডমিন রিভিউয়ে জমা দিন', 'Submit for admin review')], ['draft', T('খসড়া হিসেবে রাখুন', 'Save as draft')]] })}
      <div class="fld"><button class="btn btn-p">${T('সংরক্ষণ', 'Save')}</button></div></form>`;
  };
  S.new = () => UI.card(T('নতুন কোর্স তৈরি', 'Create a course'), `<p class="soft">${T('জমা দেওয়ার পর অ্যাডমিন অনুমোদন দিলে কোর্স সাইটে লাইভ হবে।', 'Once admin approves, the course goes live on the site.')}</p>` + PX.courseForm(null, false));
  S.edit = id => { const c = DB.newCourses.find(x => x.id === id); return c ? UI.card(T('কোর্স সম্পাদনা', 'Edit course'), PX.courseForm(c, false)) : UI.card('', UI.empty('—')); };

  PX.CHG.ctsel = el => { const f = el.form, v = el.value; f.querySelectorAll('#pf-blocks .pf').forEach(b => { b.hidden = b.dataset.f !== v; }); };
  /* "Other — type your own": show/hide the free-text box next to a program/subject select */
  PX.CHG.othersel = el => { const w = el.form.querySelector('#pf-' + el.dataset.other + '-wrap'); if (!w) return; const other = el.value === 'other'; w.hidden = !other; const inp = w.querySelector('input'); if (inp && !other) inp.value = ''; };
  /* the description box: a plain text box with a word counter (no bold / italic / list buttons) */
  PX.words = t => (window.CH && CH.plain ? CH.plain(t) : String(t || '').trim()).split(/\s+/).filter(Boolean).length;
  PX.DESC_MIN = 50; PX.DESC_MAX = 250;
  /* the course form: everything on it must be filled (video, thumbnail, start date, description, content) - returns the message to show, or '' when complete */
  PX.courseNeeds = d => {
    const ye = PX.ytReq(d.video); if (ye) return ye;
    if (!String(d.thumb || '').trim()) return T('কোর্সের থাম্বনেল ছবি দিন (বাধ্যতামূলক)', 'Add the course thumbnail image (required)');
    if (!String(d.start || '').trim()) return T('কোর্স শুরুর তারিখ দিন (বাধ্যতামূলক)', 'Pick the course start date (required)');
    const wn = PX.words(d.desc); if (wn < PX.DESC_MIN || wn > PX.DESC_MAX) return wn < PX.DESC_MIN ? T('কোর্সের বিবরণ কমপক্ষে ৫০ শব্দের হতে হবে (এখন ' + n(wn) + ')।', 'The course description needs at least 50 words (now ' + wn + ').') : T('কোর্সের বিবরণ সর্বোচ্চ ২৫০ শব্দের হতে পারে (এখন ' + n(wn) + ')।', 'The course description can have at most 250 words (now ' + wn + ').');
    if (!PX.ccTopics(d.topics_raw).some(x => x && String(x.t || '').trim())) return T('কোর্স কন্টেন্টে অন্তত একটি হেডিং দিন (বাধ্যতামূলক)', 'Add at least one heading to the course content (required)');
    return '';
  };
  const wcPaint = ta => { const el = ta && ta.form && ta.form.querySelector('[data-wc]'); if (!el) return; const w = PX.words(ta.value), okw = w >= PX.DESC_MIN && w <= PX.DESC_MAX; el.textContent = n(w) + ' / ' + n(PX.DESC_MIN) + '–' + n(PX.DESC_MAX) + ' ' + T('শব্দ', 'words'); el.className = 'rt-wc ' + (okw ? 'ok' : 'bad'); };
  document.addEventListener('input', e => { if (e.target && e.target.matches && e.target.matches('textarea[data-rtdesc]')) wcPaint(e.target); });
  new MutationObserver(() => { const ta = document.querySelector('textarea[data-rtdesc]'); if (ta && !ta.dataset.wcOn) { ta.dataset.wcOn = '1'; wcPaint(ta); } }).observe(document.documentElement, { childList: true, subtree: true });
  PX.buildPlans = d => {
    const out = {};
    CTYPES.map(x => x.id).forEach(f => {
      if (!(d.formats || []).includes(f)) return;
      const l = [];
      [0, 1, 3, 6, 12].forEach(m => { const k = `p_${f}_${m}`; if (d[k + '_on'] && +d[k + '_a'] > 0) { const disc = +d[k + '_d'] > 0 ? +d[k + '_d'] : +d[k + '_a']; const o = { key: m ? 'm' + m : 'full', m, actual: +d[k + '_a'], disc }; if (m && d[k + '_f'] !== '' && d[k + '_f'] != null && +d[k + '_f'] > 0) o.first = +d[k + '_f']; l.push(o); } });
      if (l.length) out[f] = l;
    });
    return out;
  };
  PX.newId = () => Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  /* parse the topics textarea: one topic per line, "Topic : sub, sub" -> [{ t, subs: [] }] */
  PX.buildTopics = raw => String(raw || '').split(/\r?\n/).map(line => {
    const s = line.trim(); if (!s) return null;
    const i = s.indexOf(':'), t = (i >= 0 ? s.slice(0, i) : s).trim(); if (!t) return null;
    const subs = (i >= 0 ? s.slice(i + 1) : '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 30).map(x => x.slice(0, 200));
    return { t: t.slice(0, 200), subs };
  }).filter(Boolean).slice(0, 60);
  /* a course request -> the fields of the live course it becomes. Used to publish it, and to show the admin a preview of it. */
  PX.courseFields = nc => {
    const months = Math.max(1, Math.ceil(nc.weeks / 4)), f = nc.formats[0];
    const g = (nc.plans[f] || nc.plans.group || nc.plans.one || Object.values(nc.plans)[0] || [])[0] || { actual: 0 };   /* a free course may carry no price */
    const ct = ctype(f), sx = [' · ' + ct.bn, ' · ' + ct.en];
    /* the fields an edit may change; id / pid / rating / reviews / enrolled stay as they are */
    const fields = { free: !!nc.free, program: nc.program, subject: nc.subject, subjectsMore: PX.moreSubs(nc.subject, nc.subjectsMore), programOther: nc.programOther || '', subjectOther: nc.subjectOther || '', kind: nc.kind, medium: nc.medium || 'bangla', teacher: nc.tid, base: g.actual, months, cpw: nc.cpw, weeks: nc.weeks, seats: ctSeats(f), formats: [f], video: nc.video || '', thumb: nc.thumb || '', days: nc.days, slots: nc.slots || {}, slots2: nc.slots2 || {}, dur: nc.dur || 60, time: { bn: nc.time, en: nc.time }, title: { bn: nc.title + sx[0], en: nc.title + sx[1] }, short: { bn: nc.desc || nc.title, en: nc.desc || nc.title }, plans: { [f]: nc.plans[f] }, topics: Array.isArray(nc.topics) ? nc.topics : [] };
    if ((nc.start || '').trim()) fields.start = nc.start.trim();
    return fields;
  };
  /* the same course as the website would show it, for the admin to look at before approving. Never added to COURSES. */
  PX.previewCourse = nc => Object.assign({ id: 'pv-' + nc.id, reqId: nc.id, preview: true, pid: 0, start: '2026-12-05', rating: 0, reviews: 0, enrolled: 0, featured: false }, JSON.parse(JSON.stringify(PX.courseFields(nc))));
  PX.publishCourse = nc => {
    const f = nc.formats[0], fields = PX.courseFields(nc);
    /* editing an already-live course: update it in place instead of creating a duplicate */
    const ex = nc.liveId ? (COURSES.find(c => c.id === nc.liveId) || (DB.offList || []).find(c => c.id === nc.liveId)) : null;
    if (ex) { Object.assign(ex, fields); nc.status = 'live'; return ex; }
    const id = 'c' + PX.newId() + (f === 'group' ? '' : '-' + (f === 'one' ? '1on1' : f));
    const live = Object.assign({ id, pid: Math.max(nextCoursePid(), ...(DB.offList || []).map(c => (c.pid || 0) + 1)), start: '2026-12-05', rating: 0, reviews: 0, enrolled: 0, featured: false }, fields);
    COURSES.push(live); nc.liveId = id; nc.status = 'live'; return live;
  };
  /* a live course -> the shape PX.courseForm edits (used when admin edits a course that has no backing request) */
  PX.liveToForm = c => {
    const f = (c.formats && c.formats[0]) || 'group', ct = ctype(f);
    let title = (c.title && (c.title.bn || c.title.en)) || '';
    [' · ' + ct.bn, ' · ' + ct.en].forEach(s => { if (title.endsWith(s)) title = title.slice(0, -s.length); });
    return { tid: c.teacher, free: !!c.free, title, program: c.program, subject: c.subject, subjectsMore: PX.moreSubs(c.subject, c.subjectsMore), programOther: c.programOther || '', subjectOther: c.subjectOther || '', kind: c.kind, medium: c.medium || 'bangla', weeks: c.weeks, cpw: c.cpw, days: c.days || [], slots: c.slots || {}, slots2: c.slots2 || {}, dur: c.dur || 60, time: (c.time && (c.time.bn || c.time.en)) || '', formats: [f], plans: c.plans || {}, desc: (c.short && (c.short.bn || c.short.en)) || '', video: c.video || '', thumb: c.thumb || '', topics: c.topics || [], start: c.start || '', liveId: c.id };
  };
  PX.FORMS.newcourse = (f, d) => {
    d.formats = [].concat(d.formats || []).slice(0, 1);
    const plans = PX.buildPlans(d);
    const SL = PX.slotsOf(d); if (SL.err) { PX.toast(SL.err); return; }
    if (!(d.days || []).length || !(d.formats || []).length) { PX.toast(T('ক্লাসের দিন ও ধরন বেছে নিন', 'Pick class days and a class type')); return; }
    if (!d.free && !(d.formats || []).every(x => plans[x])) { PX.toast(T('বেছে নেওয়া ধরনের জন্য অন্তত একটি মেয়াদের দাম দিন', 'Add at least one priced tenure for the chosen class type')); return; }
    const ye = f.dataset.id ? PX.ytCheck(d.video) : PX.courseNeeds(d); if (ye) { const e = f.querySelector('[data-yte]'); if (e) e.textContent = ye; PX.toast(ye); return; }
    if (d.program === 'other' && !(d.program_other || '').trim()) { PX.toast(T('অন্যান্য প্রোগ্রামের নাম লিখুন', 'Type the name of the other program')); return; }
    if (d.subject === 'other' && !(d.subject_other || '').trim()) { PX.toast(T('অন্যান্য বিষয়ের নাম লিখুন', 'Type the name of the other subject')); return; }
    const admin = !!f.dataset.admin, tid = admin ? d.tid : TID;
    const rec = { id: f.dataset.id || 'n' + PX.newId(), tid, free: !!d.free, title: d.title, program: d.program, subject: d.subject, subjectsMore: PX.moreSubs(d.subject, [d.subject2, d.subject3]), programOther: d.program === 'other' ? (d.program_other || '').trim().slice(0, 80) : '', subjectOther: d.subject === 'other' ? (d.subject_other || '').trim().slice(0, 80) : '', kind: d.kind, medium: d.medium || 'bangla', weeks: +d.weeks, cpw: +d.cpw, days: SL.days, slots: SL.slots, slots2: SL.slots2, dur: SL.dur, time: SL.time, formats: d.formats, desc: d.desc, video: (d.video || '').trim(), thumb: d.thumb || '', plans, topics: PX.ccTopics(d.topics_raw), start: (d.start || '').trim(), date: PX.realDate(), status: d.status, reason: '' };
    const ex = DB.newCourses.findIndex(x => x.id === rec.id); if (ex >= 0) { rec.liveId = DB.newCourses[ex].liveId; DB.newCourses[ex] = rec; } else DB.newCourses.push(rec);
    if (admin && d.status === 'live') PX.publishCourse(rec);
    PX.toast(admin ? (d.status === 'live' ? T('কোর্স লাইভ হয়েছে', 'Course is live') : T('খসড়া সংরক্ষিত', 'Saved')) : (d.status === 'review' ? T('অ্যাডমিন রিভিউয়ে জমা হয়েছে', 'Submitted for review') : T('খসড়া সংরক্ষিত', 'Draft saved')));
    location.hash = admin ? '#a-courses' : '#t-courses';
  };

  /* ---------- অ্যাকশন ---------- */
  const A = PX.ACT, F = PX.FORMS;

  /* ---------- Course content builder (headings -> topics; add / edit / delete / reorder) ----------
     Produces the same `topics` structure the public course page already renders. Its state lives in the visible rows
     plus a hidden input (name="topics_raw") so the course form's draft auto-save and submit both pick it up. */
  const ccRows = secs => (((secs && secs.length) ? secs : []).map((s, i) => `<div class="cc-head" data-i="${i}">
      <div class="cc-hrow"><input type="text" class="cc-htitle" value="${esc(s.t || '')}" placeholder="${T('হেডিং / মডিউল', 'Heading / module')}" maxlength="200">
        <span class="cc-hb"><button type="button" class="cc-ib" data-pa="cchmove" data-i="${i}" data-d="-1" aria-label="${T('উপরে', 'Up')}">↑</button><button type="button" class="cc-ib" data-pa="cchmove" data-i="${i}" data-d="1" aria-label="${T('নিচে', 'Down')}">↓</button><button type="button" class="cc-ib cc-x" data-pa="cchdel" data-i="${i}" aria-label="${T('হেডিং মুছুন', 'Delete heading')}">✕</button></span></div>
      <div class="cc-topics">${(s.subs || []).map((tp, j) => `<div class="cc-trow"><span class="cc-dot"></span><input type="text" class="cc-topic" value="${esc(tp)}" placeholder="${T('টপিক', 'Topic')}" maxlength="200"><button type="button" class="cc-ib cc-x" data-pa="cctdel" data-i="${i}" data-j="${j}" aria-label="${T('টপিক মুছুন', 'Delete topic')}">✕</button></div>`).join('')}</div>
      <button type="button" class="btn btn-o btn-xs cc-addt" data-pa="ccaddtopic" data-i="${i}">${ic('plus')} ${T('টপিক যোগ করুন', 'Add topic')}</button>
    </div>`).join('')) || `<p class="mute sm cc-empty">${T('এখনো কোনো হেডিং নেই। নিচের বোতাম দিয়ে শুরু করুন।', 'No headings yet. Start with the button below.')}</p>`;
  PX.ccBuilder = topics => `<div class="fld full"><label>${T('কোর্স কন্টেন্ট (হেডিং ও টপিক)', 'Course content (headings & topics)')}<b class="rq"> *</b></label>
    <div class="cc-builder" id="cc-builder">${ccRows(topics || [])}</div>
    <input type="hidden" name="topics_raw" id="cc-json" value="${esc(JSON.stringify(topics || []))}">
    <div class="cc-badd"><button type="button" class="btn btn-o btn-sm" data-pa="ccaddhead">${ic('plus')} ${T('হেডিং যোগ করুন', 'Add heading')}</button></div>
    <small class="hint">${T('প্রতিটি হেডিং-এর নিচে এক এক করে টপিক যোগ করুন; এডিট, মুছে ফেলা ও উপরে-নিচে সরানো যায়। পাবলিক কোর্স পেজে এটাই “কোর্স কন্টেন্ট” সেকশনে দেখাবে।', 'Add topics one by one under each heading; you can edit, delete and reorder. This is what shows in the public “Course content” section.')}</small></div>`;
  PX.ccReadDom = () => { const box = document.getElementById('cc-builder'); if (!box) return null; return Array.prototype.map.call(box.querySelectorAll('.cc-head'), h => ({ t: (h.querySelector('.cc-htitle') || {}).value || '', subs: Array.prototype.map.call(h.querySelectorAll('.cc-topic'), i => i.value || '') })); };
  const ccSync = () => { const j = document.getElementById('cc-json'), dom = PX.ccReadDom(); if (j && dom) j.value = JSON.stringify(dom); };
  const ccRerender = arr => { const box = document.getElementById('cc-builder'); if (box) { box.innerHTML = ccRows(arr); ccSync(); } };
  PX.ccRebuild = () => { const j = document.getElementById('cc-json'); if (!j) return; let a = []; try { a = JSON.parse(j.value || '[]'); } catch (e) {} if (Array.isArray(a)) ccRerender(a); };
  PX.ccClean = arr => (arr || []).map(s => ({ t: String(s.t || '').trim().slice(0, 200), subs: (s.subs || []).map(x => String(x || '').trim().slice(0, 200)).filter(Boolean).slice(0, 30) })).filter(s => s.t || s.subs.length).slice(0, 60);
  PX.ccTopics = raw => { const dom = PX.ccReadDom(); if (dom) return PX.ccClean(dom); try { const j = JSON.parse(raw || '[]'); if (Array.isArray(j)) return PX.ccClean(j); } catch (e) {} return PX.buildTopics(raw); };
  A.ccaddhead = () => { const a = PX.ccReadDom() || []; a.push({ t: '', subs: [''] }); ccRerender(a); };
  A.ccaddtopic = el => { const a = PX.ccReadDom() || [], i = +el.dataset.i; if (a[i]) a[i].subs.push(''); ccRerender(a); };
  A.cchdel = el => { const a = PX.ccReadDom() || []; a.splice(+el.dataset.i, 1); ccRerender(a); };
  A.cctdel = el => { const a = PX.ccReadDom() || [], i = +el.dataset.i, j = +el.dataset.j; if (a[i]) a[i].subs.splice(j, 1); ccRerender(a); };
  A.cchmove = el => { const a = PX.ccReadDom() || [], i = +el.dataset.i, d = +el.dataset.d, k = i + d; if (k >= 0 && k < a.length) { const t = a[i]; a[i] = a[k]; a[k] = t; } ccRerender(a); };
  document.addEventListener('input', e => { if (e.target && e.target.closest && e.target.closest('#cc-builder')) ccSync(); });
  A.tjoin = a => { const s = PX.session(a.dataset.sid); PX.modal(T('ক্লাস শুরু হচ্ছে', 'Starting class'), `<p>${esc(UI.sessLine(s))}</p><p class="soft">${T('ডেমোতে আসল ভিডিও কল নেই; বাস্তবে এখান থেকে লাইভ ক্লাস রুম খুলবে।', 'No real call in the demo.')}</p><button class="btn btn-p" data-pa="close">OK</button>`); };
  A.goposts = a => { PX.S.tab['tc' + a.dataset.cid] = 'posts'; location.hash = '#t-course-' + a.dataset.cid; PX.refresh(); };
  A.bonus = a => { const m = DB.extra[a.dataset.cid] = DB.extra[a.dataset.cid] || {}; m[a.dataset.uid] = (m[a.dataset.uid] || 0) + 5; PX.refresh(); };
  A.cwd = a => { const c = DB.newCourses.find(x => x.id === a.dataset.id && x.tid === TID && x.status === 'review'); if (!c) return; c.status = 'draft'; PX.toast(T('রিকোয়েস্ট প্রত্যাহার, খসড়ায় ফেরত', 'Withdrawn — back to draft')); PX.refresh(); };
  A.rqwd = a => { const r = DB.resched.find(x => x.id === a.dataset.id && x.tid === TID && x.status === 'pending'); if (!r) return; r.status = 'withdrawn'; PX.toast(T('শিডিউল রিকোয়েস্ট প্রত্যাহার হয়েছে', 'Reschedule request withdrawn')); PX.refresh(); };
  A.blockcls = a => { const s = PX.session(a.dataset.sid); DB.blocked.push({ sid: s.id, cid: s.cid }); PX.toast(T('ক্লাস ব্লক হয়েছে; স্টুডেন্টরা নোটিশ পাবে', 'Class blocked; students notified')); PX.refresh(); };
  A.unblockcls = a => { DB.blocked = DB.blocked.filter(b => b.sid !== a.dataset.sid); PX.refresh(); };
  A.cptoggle = a => { const c = DB.coupons.find(x => x.code === a.dataset.code); c.active = !c.active; PX.refresh(); };
  A.msgstu = a => { const u = DB.crm.find(x => x.id === a.dataset.uid); PX.modal(T('মেসেজ — ', 'Message — ') + esc(u.name), `<form data-pf="tmsg" data-uid="${u.id}">${UI.fi({ name: 'text', label: T('বার্তা', 'Message'), rows: 3, req: 1 })}<label class="ck"><input type="checkbox" name="cc"><span>${T('অভিভাবককে (' + esc(u.guardian.name) + ') অনুলিপি', 'Copy guardian (' + esc(u.guardian.name) + ')')}</span></label><button class="btn btn-p btn-sm">${T('পাঠান', 'Send')}</button></form>`); };
  F.tmsg = () => { PX.closeModal(); PX.toast(T('বার্তা পাঠানো হয়েছে', 'Message sent')); };
  F.tpost = (f, d) => { PX.posts(f.dataset.cid); DB.posts.push({ id: 'po' + Date.now(), cid: f.dataset.cid, type: d.type, title: d.title, body: d.body, files: (d.files || []).map(x => x.name), date: TODAY, by: TEACH(TID).n.bn }); PX.toast(T('প্রকাশিত হয়েছে', 'Published')); PX.refresh(); };
  F.tquiz = (f, d) => { PX.quizzesOf(f.dataset.cid); DB.quizzes.push({ id: 'q' + Date.now(), cid: f.dataset.cid, title: d.title, date: d.date, dur: +d.dur || 15, type: COURSE(f.dataset.cid).subject, done: false }); PX.refresh(); };
  F.trec = (f, d) => { PX.recs(f.dataset.cid).unshift({ id: 'r' + Date.now(), title: d.title, dur: d.dur || '—', date: TODAY }); PX.refresh(); };
  F.resched = (f, d) => {
    const s = PX.session(f.dataset.sid), er = f.querySelector('#rs-err'), bad = m => { er.textContent = m; };
    const taken = (dt, tm) => mineLive().some(c => PX.sessions(c.id).some(x => x.id !== s.id && x.date === dt && String(x.time).trim() === String(tm).trim() && PX.sstate(x) !== 'cancelled'));
    const chk = (dt, tm, lab) => {
      if (!dt || !(tm || '').trim()) return T(lab + ': তারিখ ও সময় দিন', lab + ': enter date and time');
      if (dt < TODAY) return T(lab + ': তারিখ আজকের বা পরের হতে হবে', lab + ': date must be today or later');
      if (dt === s.date && String(tm).trim() === String(s.time).trim()) return T(lab + ': বর্তমান শিডিউলের মতোই', lab + ': same as the current schedule');
      if (taken(dt, tm)) return T(lab + ': ওই সময়ে আপনার আরেকটি ক্লাস আছে', lab + ': you already have a class at that time');
      return '';
    };
    let m = chk(d.newDate, d.newTime, T('অল্টারনেটিভ ১', 'Alternative 1')); if (m) return bad(m);
    const has2 = d.alt2Date || (d.alt2Time || '').trim();
    if (has2) { m = chk(d.alt2Date, d.alt2Time, T('অল্টারনেটিভ ২', 'Alternative 2')); if (m) return bad(m); if (d.alt2Date === d.newDate && String(d.alt2Time).trim() === String(d.newTime).trim()) return bad(T('দুটি বিকল্প একই', 'The two alternatives are identical')); }
    if (!(d.reason || '').trim()) return bad(T('কারণ লিখুন', 'Enter a reason'));
    DB.resched.push({ id: 'rq' + (DB.resched.length + 1), sid: s.id, cid: s.cid, tid: TID, curDate: s.date, curTime: s.time, newDate: d.newDate, newTime: d.newTime.trim(), alt2Date: has2 ? d.alt2Date : '', alt2Time: has2 ? d.alt2Time.trim() : '', reason: d.reason.trim(), status: 'pending', date: TODAY });
    PX.toast(T('অল্টারনেটিভ শিডিউলসহ অনুরোধ স্টুডেন্টদের কাছে গেছে', 'Request with alternative schedule sent to the students')); PX.refresh();
  };
  F.att = (f, d) => { const s = f.dataset.sid; DB.att[s] = {}; PX.roster(PX.session(s).cid).forEach(u => { DB.att[s][u.id] = (d.p || []).includes(u.id); }); PX.toast(T('উপস্থিতি সংরক্ষিত', 'Saved')); PX.refresh(); };
  F.coupon = (f, d) => {
    const code = d.code.trim().toUpperCase(); if (DB.coupons.some(c => c.code === code)) { PX.toast(T('এই কোড আগে থেকেই আছে', 'Code exists')); return; }
    if (!/^[A-Z0-9_-]{2,30}$/.test(code)) { PX.toast(T('কোডে শুধু ইংরেজি অক্ষর ও সংখ্যা দিন (২–৩০টি, ফাঁকা ছাড়া)', 'Use only English letters and numbers in the code (2–30, no spaces)')); return; }
    const by = f.dataset.by, ok = PX.scopeOpts(by === 'admin' ? '' : by).some(x => x[0] === (d.scope || ''));
    if (!ok) { PX.toast(T('এই কোর্স/স্কোপে কুপন দেওয়ার অনুমতি নেই', 'Not allowed for this scope')); return; }
    if (!(+d.v > 0) || (d.type === 'pct' && +d.v > 100)) { PX.toast(T('ছাড়ের পরিমাণ ঠিক নয় (শতকরা ১–১০০)', 'Invalid value (percent must be 1–100)')); return; }
    if (!d.expiry || d.expiry < (PX.realAdmin && PX.realAdmin() ? PX.realDate() : PX.TODAY)) { PX.toast(T('মেয়াদ আজকের পরে হতে হবে', 'Expiry must be in the future')); return; }
    DB.coupons.unshift({ id: code, code, type: d.type, v: +d.v, scope: d.scope || '', by: f.dataset.by, active: true, uses: 0, limit: Math.max(1, Math.round(+d.limit) || 50), expiry: d.expiry }); PX.toast(T('কুপন তৈরি হয়েছে', 'Coupon created')); PX.refresh();
  };
  PX.CHG.upnote = el => { const s = PX.session(el.dataset.sid); Array.from(el.files).forEach(f => s.notes.push({ name: f.name, size: Math.max(1, Math.round(f.size / 1024)) })); PX.toast(T('নোট যোগ হয়েছে', 'Note added')); PX.refresh(); };
  PX.CHG.tdoc = () => PX.toast(T('ডকুমেন্ট জমা হয়েছে, অ্যাডমিন যাচাই করবে', 'Uploaded; admin will verify'));
})();
