/* Free introductory (demo) classes, inside the portals:
     - PX.demoMentor()  the mentor's "Intro class" page: on/off, up to 10 weekly times (day, time, 15 or 30 minutes), one Meet or Zoom link,
                        and the students who booked (Join, Move, Cancel)
     - PX.demoAdmin()   the admin's "Demo classes" list: every booking with search and filters
   Server: /api/teacher {op:'demoget'|'demosave'|'democancel'|'demoresched'|'demojoin'} and GET /api/admin/demo (see server/demo.js).
   This file only draws and sends; the rules (one hour cut-off, who may do what, when the link opens) are enforced on the server. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const L = o => esc(window.CH ? CH.L(o) : (o && (o.en || o.bn)) || '');

  /* Bangladesh's week starts on Saturday */
  const DAYS = [6, 0, 1, 2, 3, 4, 5];
  const DAYN = { 0: ['রবিবার', 'Sunday'], 1: ['সোমবার', 'Monday'], 2: ['মঙ্গলবার', 'Tuesday'], 3: ['বুধবার', 'Wednesday'], 4: ['বৃহস্পতিবার', 'Thursday'], 5: ['শুক্রবার', 'Friday'], 6: ['শনিবার', 'Saturday'] };
  const dayName = d => T(DAYN[d][0], DAYN[d][1]);
  const tm = t => { const h = +String(t).slice(0, 2); return n(((h % 12) || 12) + ':' + String(t).slice(3)) + ' ' + (h >= 12 ? 'PM' : 'AM'); };
  const dt = d => new Date(d + 'T00:00:00Z').toLocaleDateString(T('bn-BD', 'en-GB'), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

  const ERR = {
    NO_LINK: ['চালু করতে আগে Google Meet বা Zoom লিংক দিন।', 'Add a Google Meet or Zoom link before switching on.'],
    NO_SLOTS: ['চালু করতে অন্তত একটি সময় যোগ করুন।', 'Add at least one time before switching on.'],
    BAD_LINK: ['শুধু https দিয়ে শুরু হওয়া Google Meet বা Zoom লিংক দেওয়া যাবে।', 'Only a Google Meet or Zoom link that starts with https is accepted.'],
    BAD_SLOT: ['একটি সময় ঠিক নেই। দিন, সময় ও ১৫ বা ৩০ মিনিট দিন।', 'One of the times is not valid. Give a day, a time and 15 or 30 minutes.'],
    TOO_MANY_SLOTS: ['সপ্তাহে সর্বোচ্চ ১০টি সময় দেওয়া যাবে।', 'You can add at most 10 times a week.'],
    BAD_TIME: ['সময়টি অন্তত ৩০ মিনিট পরের হতে হবে।', 'The new time must be at least 30 minutes from now.'],
    NOT_ACTIVE: ['এই ক্লাসটি আর সক্রিয় নেই।', 'This class is no longer active.'],
    NOT_OPEN: ['ক্লাসের লিংক শুরুর ১৫ মিনিট আগে থেকে খুলবে।', 'The class link opens 15 minutes before the class.'],
    CLOSED: ['ক্লাসের সময় শেষ হয়ে গেছে।', 'The class time is over.'],
    CONFLICT: ['অন্য কেউ এটি বদলেছেন। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।', 'It was changed somewhere else. Refresh the page and try again.'],
    PENDING: ['আপনার ভেরিফিকেশন এখনো চলছে।', 'Your verification is still in progress.']
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('এখন করা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not do that now. Check your connection and try again.'));

  const call = async (path, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };
  const ok = r => r.status === 200 && r.j && r.j.ok;
  const status = (s, why) => s === 'booked' ? UI.chip(T('আসন্ন', 'Upcoming'), 'warn') : s === 'done' ? UI.chip(T('সম্পন্ন', 'Done'), 'ok')
    : UI.chip(T('বাতিল', 'Cancelled'), 'bad') + (why ? ` <small class="mute">${esc(why)}</small>` : '');

  /* ================= the mentor's page ================= */
  const M = { loaded: false, loading: false, err: '', form: null, bookings: [], max: 10, moving: '', saving: false };
  const mLoad = async () => {
    if (M.loading) return; M.loading = true; M.err = '';
    const r = await call('/api/teacher', { op: 'demoget' });
    M.loading = false;
    if (ok(r)) { M.form = JSON.parse(JSON.stringify(r.j.settings || { on: false, link: '', slots: [] })); M.bookings = r.j.bookings || []; M.max = r.j.max || 10; M.needLink = r.j.needLink !== false; M.loaded = true; } else M.err = errText(r.j && r.j.code);
    if (/^#t-(demo|home)/.test(location.hash)) PX.refresh();
  };
  /* the mentor's booked intro classes, for the dashboard's list of classes to start (loads them the first time it is asked) */
  PX.demoMine = () => { if (!M.loaded && !M.err && !M.loading) setTimeout(mLoad, 0); return { loaded: M.loaded, bookings: M.bookings || [] }; };

  PX.demoMentor = () => {
    if (!M.loaded && !M.err) { setTimeout(mLoad, 0); return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`; }
    if (!M.loaded) return `<div class="card adm-msg">${esc(M.err)}</div>`;
    const f = M.form, slots = f.slots || [];
    const row = (s, i) => `<div class="dm-srow">
      <label><small>${T('দিন', 'Day')}</small><select data-dmf="day" data-i="${i}">${DAYS.map(d => `<option value="${d}"${+s.day === d ? ' selected' : ''}>${dayName(d)}</option>`).join('')}</select></label>
      <label><small>${T('সময়', 'Time')}</small><input type="time" data-dmf="time" data-i="${i}" value="${esc(s.time)}" required></label>
      <label><small>${T('সময়কাল', 'Length')}</small><select data-dmf="mins" data-i="${i}"><option value="15"${+s.mins === 15 ? ' selected' : ''}>${n(15)} ${T('মিনিট', 'minutes')}</option><option value="30"${+s.mins === 30 ? ' selected' : ''}>${n(30)} ${T('মিনিট', 'minutes')}</option></select></label>
      <button type="button" class="btn btn-o btn-sm" data-dm="rm" data-i="${i}">${T('মুছুন', 'Remove')}</button></div>`;
    const setCard = UI.card(T('ইন্ট্রোডাক্টরি (ডেমো) ক্লাস সেটিংস', 'Introductory (demo) class settings'), `
      <p class="soft">${T('এটি সম্পূর্ণ ফ্রি ক্লাস। স্টুডেন্ট বা অভিভাবক আপনার প্রোফাইল থেকে নিচের সময়গুলোর একটি বুক করবেন। একই সময়ে একাধিক স্টুডেন্ট বুক করতে পারবেন। সময় বাংলাদেশ সময়ে।', 'This class is completely free. A student or parent books one of the times below from your profile. Several students can book the same time. Times are Bangladesh time.')}</p>
      <label class="dm-on"><input type="checkbox" data-dmf="on"${f.on ? ' checked' : ''}> <b>${f.on ? T('চালু আছে', 'Switched on') : T('বন্ধ আছে', 'Switched off')}</b> <small class="mute">${T('বন্ধ করলে নতুন বুকিং নেওয়া হবে না; আগের বুকিং থাকবে।', 'When off, no new bookings are taken; existing bookings stay.')}</small></label>
      ${M.needLink ? `<div class="fld full"><label><small>${T('Google Meet বা Zoom লিংক', 'Google Meet or Zoom link')}</small><input type="url" data-dmf="link" value="${esc(f.link)}" placeholder="https://meet.google.com/abc-defg-hij"></label>
        <small class="mute">${T('ক্লাস শুরুর ১৫ মিনিট আগে থেকে এই লিংক দেখা যাবে; তার আগে কেউ দেখতে পাবে না।', 'Nobody sees this link until 15 minutes before a class.')}</small></div>` : `<p class="soft" data-dm-roomnote>${T('আপনার কোর্সগুলো ছাত্র.com ক্লাসরুমে চলে, তাই ইন্ট্রো ক্লাসও এই সাইটের ভেতরেই হবে। কোনো লিংক দিতে হবে না।', 'Your courses run in the ছাত্র.com classroom, so the intro class is held inside this site too. No link is needed.')}</p>`}
      <h4 style="margin:1rem 0 .4rem">${T('সপ্তাহের সময়', 'Weekly times')} <small class="mute">(${n(slots.length)}/${n(M.max)})</small></h4>
      ${slots.length ? slots.map(row).join('') : UI.empty(T('এখনো কোনো সময় নেই।', 'No times yet.'))}
      <div class="btns"><button type="button" class="btn btn-o btn-sm" data-dm="add"${slots.length >= M.max ? ' disabled' : ''}>+ ${T('সময় যোগ করুন', 'Add a time')}</button>
        <button type="button" class="btn btn-p" data-dm="save"${M.saving ? ' disabled' : ''}>${T('সংরক্ষণ করুন', 'Save')}</button></div><small class="err" data-dm-err role="alert"></small>`);
    const up = M.bookings.filter(b => b.status === 'booked'), past = M.bookings.filter(b => b.status !== 'booked');
    const acts = b => `<div class="dm-acts">${b.open ? `<button type="button" class="btn btn-p btn-sm" data-dm="join" data-id="${esc(b.id)}">${T('এখনই যোগ দিন', 'Join now')}</button>` : ''}
      <button type="button" class="btn btn-o btn-sm" data-dm="move" data-id="${esc(b.id)}">${T('সময় বদলান', 'Move')}</button>
      <button type="button" class="btn btn-o btn-sm" data-dm="cancel" data-id="${esc(b.id)}">${T('বাতিল', 'Cancel')}</button></div>`
      + (M.moving === b.id ? `<div class="dm-move"><input type="date" data-dmf="mdate" value="${esc(b.date)}"><input type="time" data-dmf="mtime" value="${esc(b.time)}"><button type="button" class="btn btn-p btn-sm" data-dm="moveok" data-id="${esc(b.id)}">${T('নিশ্চিত', 'Confirm')}</button></div>` : '');
    const upTbl = up.length ? UI.tbl([T('স্টুডেন্ট', 'Student'), T('কোর্স', 'Course'), T('তারিখ ও সময়', 'Date & time'), T('অ্যাকশন', 'Actions')],
      up.slice().reverse().map(b => [`<b>${esc(b.sname)}</b>`, L(b.ctitle), `${esc(dt(b.date))}<br>${tm(b.time)} · ${n(b.mins)} ${T('মিনিট', 'min')}`, acts(b)]))
      : UI.empty(T('আসন্ন কোনো ডেমো ক্লাস নেই।', 'No upcoming demo classes.'));
    const pastTbl = past.length ? UI.tbl([T('স্টুডেন্ট', 'Student'), T('কোর্স', 'Course'), T('তারিখ ও সময়', 'Date & time'), T('অবস্থা', 'Status')],
      past.map(b => [`<b>${esc(b.sname)}</b>`, L(b.ctitle), `${esc(dt(b.date))}<br>${tm(b.time)}`, status(b.status, b.why)])) : UI.empty(T('এখনো কিছু নেই।', 'Nothing yet.'));
    return setCard + UI.card(T('আসন্ন ডেমো ক্লাস (যারা বুক করেছেন)', 'Upcoming demo classes (students who booked)'), upTbl)
      + UI.card(T('আগের ডেমো ক্লাস', 'Past demo classes'), pastTbl)
      + `<p class="soft">${T('ক্লাসের ১৫ মিনিট আগে থেকে “জয়েন” বাটন আসবে। মেন্টর ও স্টুডেন্ট দুজন জয়েন করলে ক্লাস “সম্পন্ন” ধরা হবে; কেউ না ঢুকলে “বাতিল” দেখাবে। ক্লাস শুরুর ১ ঘণ্টা আগের পর নতুন বুকিং নেওয়া হয় না।', 'The Join button appears 15 minutes before a class. A class counts as done when both you and the student have joined; if someone never joins it shows as cancelled. New bookings close 1 hour before a class.')}</p>`;
  };

  /* what the person typed stays in M.form, so adding or removing a row never loses it */
  const sync = el => {
    if (!M.form) return; const k = el.getAttribute('data-dmf'), i = +el.getAttribute('data-i');
    if (k === 'on') M.form.on = el.checked; else if (k === 'link') M.form.link = el.value.trim();
    else if (['day', 'mins'].includes(k)) M.form.slots[i][k] = +el.value; else if (k === 'time') M.form.slots[i].time = el.value;
  };
  document.addEventListener('input', e => { const el = e.target.closest && e.target.closest('[data-dmf]'); if (el && /^#t-demo/.test(location.hash) && !/^m(date|time)$/.test(el.getAttribute('data-dmf'))) sync(el); });
  document.addEventListener('change', e => {
    const el = e.target.closest && e.target.closest('[data-dmf]'); if (!el || !/^#t-demo/.test(location.hash)) return;
    if (/^m(date|time)$/.test(el.getAttribute('data-dmf'))) return;
    sync(el); if (el.getAttribute('data-dmf') === 'on') PX.refresh();
  });
  const msg = (t, bad) => { const el = document.querySelector('[data-dm-err]'); if (el) el.textContent = bad ? t : ''; if (!bad && PX.toast) PX.toast(t); };

  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-dm]'); if (!b) return;
    const a = b.getAttribute('data-dm'), id = b.getAttribute('data-id');
    /* everything here belongs to the Intro class page, except Join, which the mentor's dashboard also offers */
    if (!/^#t-demo/.test(location.hash) && !(a === 'join' && /^#t-home/.test(location.hash))) return;
    if (a === 'add') { if (M.form.slots.length < M.max) { M.form.slots.push({ day: 6, time: '17:00', mins: 15 }); PX.refresh(); } return; }
    if (a === 'rm') { M.form.slots.splice(+b.getAttribute('data-i'), 1); PX.refresh(); return; }
    if (a === 'save') {
      M.saving = true; b.disabled = true;
      const r = await call('/api/teacher', { op: 'demosave', data: M.form });
      M.saving = false; b.disabled = false;
      if (ok(r)) { M.form = JSON.parse(JSON.stringify(r.j.settings || { on: false, link: '', slots: [] })); msg(T('সংরক্ষিত হয়েছে।', 'Saved.')); PX.refresh(); } else msg(errText(r.j && r.j.code), true);
      return;
    }
    if (a === 'move') { M.moving = M.moving === id ? '' : id; PX.refresh(); return; }
    if (a === 'moveok') {
      const w = b.parentElement, d = w.querySelector('[data-dmf=mdate]').value, t = w.querySelector('[data-dmf=mtime]').value;
      b.disabled = true; const r = await call('/api/teacher', { op: 'demoresched', id, date: d, time: t }); b.disabled = false;
      if (ok(r)) { M.moving = ''; M.loaded = false; msg(T('সময় বদলানো হয়েছে; দুজনকে ইমেইল গেছে।', 'Time changed; both people were e-mailed.')); mLoad(); } else if (PX.toast) PX.toast(errText(r.j && r.j.code));
      return;
    }
    if (a === 'cancel') {
      if (!window.confirm(T('এই ডেমো ক্লাসটি বাতিল করবেন? স্টুডেন্টকে ইমেইল যাবে।', 'Cancel this demo class? The student will be e-mailed.'))) return;
      b.disabled = true; const r = await call('/api/teacher', { op: 'democancel', id }); b.disabled = false;
      if (ok(r)) { M.loaded = false; mLoad(); } else if (PX.toast) PX.toast(errText(r.j && r.j.code));
      return;
    }
    if (a === 'join') {
      const w = window.open('', '_blank'); b.disabled = true;
      const r = await call('/api/teacher', { op: 'demojoin', id }); b.disabled = false;
      if (r.status === 200 && r.j && r.j.link) { if (w) w.location = r.j.link; else location.href = r.j.link; } else { if (w) w.close(); if (PX.toast) PX.toast(errText(r.j && r.j.code)); }
    }
  });
  /* a mentor leaving the page and coming back sees fresh bookings */
  window.addEventListener('hashchange', () => { if (!/^#t-demo/.test(location.hash)) { M.loaded = false; M.moving = ''; } });

  /* ================= the admin's list ================= */
  const D = { loaded: false, loading: false, err: '', rows: [], counts: { all: 0, upcoming: 0, done: 0, cancelled: 0 }, q: '', status: '', from: '', to: '' };
  const dLoad = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const qs = ['q=' + encodeURIComponent(D.q), 'status=' + encodeURIComponent(D.status), 'from=' + D.from, 'to=' + D.to].join('&');
    const r = await call('/api/admin/demo?' + qs);
    D.loading = false;
    if (ok(r)) { D.rows = r.j.rows || []; D.counts = r.j.counts || D.counts; D.loaded = true; } else D.err = r.status === 403 ? T('এই অংশে প্রবেশাধিকার নেই।', 'No access to this section.') : errText(r.j && r.j.code);
    if (/^#a-demo/.test(location.hash)) PX.refresh();
  };
  PX.demoAdmin = () => {
    if (!D.loaded && !D.err) { setTimeout(dLoad, 0); return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`; }
    if (!D.loaded) return `<div class="card adm-msg">${esc(D.err)}</div>`;
    const c = D.counts, sel = (v, l) => `<option value="${v}"${D.status === v ? ' selected' : ''}>${l}</option>`;
    const kp = `<div class="kpis">${UI.kpi(T('সব ডেমো', 'All demos'), n(c.all))}${UI.kpi(T('আসন্ন', 'Upcoming'), n(c.upcoming), '', 'warn')}${UI.kpi(T('সম্পন্ন', 'Done'), n(c.done), '', 'ok')}${UI.kpi(T('বাতিল', 'Cancelled'), n(c.cancelled), '', 'bad')}</div>`;
    const filters = `<div class="tfl-row" data-dqbox>
      <label class="tfl"><small>${T('খুঁজুন', 'Search')}</small><input data-dmf="aq" value="${esc(D.q)}" placeholder="${T('নাম, ফোন, ইমেইল, মেন্টর', 'Name, phone, e-mail, mentor')}"></label>
      <label class="tfl"><small>${T('অবস্থা', 'Status')}</small><select data-dmf="astatus">${sel('', T('সব', 'All'))}${sel('upcoming', T('আসন্ন', 'Upcoming'))}${sel('done', T('সম্পন্ন', 'Done'))}${sel('cancelled', T('বাতিল', 'Cancelled'))}</select></label>
      <label class="tfl"><small>${T('থেকে', 'From')}</small><input type="date" data-dmf="afrom" value="${esc(D.from)}"></label>
      <label class="tfl"><small>${T('পর্যন্ত', 'To')}</small><input type="date" data-dmf="ato" value="${esc(D.to)}"></label>
      ${UI.dateQuick()}<button type="button" class="btn btn-p btn-sm" data-dma="go" data-dqgo>${T('খুঁজুন', 'Search')}</button><button type="button" class="btn btn-o btn-sm" data-dma="clear">${T('সব দেখান', 'Clear')}</button></div>`;
    const who = r => `<small>${r.sj ? '✓' : '–'} ${T('স্টুডেন্ট', 'Student')} · ${r.tj ? '✓' : '–'} ${T('মেন্টর', 'Mentor')}</small>`;
    const tbl = D.rows.length ? UI.tbl([T('স্টুডেন্ট', 'Student'), T('ফোন', 'Phone'), T('মেন্টর', 'Mentor'), T('কোর্স', 'Course'), T('তারিখ ও সময়', 'Date & time'), T('অবস্থা', 'Status'), T('জয়েন', 'Joined')],
      D.rows.map(r => [`<b>${esc(r.sname)}</b><br><small>${esc(r.semail)}</small>`, esc(r.phone), esc(r.tname), L(r.ctitle), `${esc(dt(r.date))}<br>${tm(r.time)} · ${n(r.mins)} ${T('মিনিট', 'min')}`, status(r.status, r.why), who(r)]))
      : UI.empty(T('কোনো ডেমো ক্লাস পাওয়া যায়নি।', 'No demo classes found.'));
    return kp + UI.card(T('ডেমো ক্লাস (ফ্রি ইন্ট্রোডাক্টরি)', 'Demo classes (free introductory)'), filters + tbl)
      + `<p class="soft">${T('“সম্পন্ন” মানে মেন্টর ও স্টুডেন্ট দুজনই জয়েন বাটনে চেপেছেন। কেউ না ঢুকলে ক্লাস শেষে “বাতিল” দেখায়।', '“Done” means both the mentor and the student pressed Join. If someone never joined, the class shows as cancelled after it ends.')}</p>`;
  };
  document.addEventListener('input', e => {
    const el = e.target.closest && e.target.closest('[data-dmf^=a]'); if (!el || !/^#a-demo/.test(location.hash)) return;
    const k = el.getAttribute('data-dmf'); if (k === 'aq') D.q = el.value; else if (k === 'astatus') D.status = el.value; else if (k === 'afrom') D.from = el.value; else if (k === 'ato') D.to = el.value;
  });
  document.addEventListener('change', e => { const el = e.target.closest && e.target.closest('[data-dmf^=a]'); if (el && /^#a-demo/.test(location.hash)) { D.loaded = false; dLoad(); } });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest && e.target.closest('[data-dmf=aq]') && /^#a-demo/.test(location.hash)) { e.preventDefault(); D.loaded = false; dLoad(); } });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-dma]'); if (!b || !/^#a-demo/.test(location.hash)) return;
    if (b.getAttribute('data-dma') === 'clear') { D.q = ''; D.status = ''; D.from = ''; D.to = ''; }
    D.loaded = false; dLoad();
  });
  window.addEventListener('hashchange', () => { if (!/^#a-demo/.test(location.hash)) D.loaded = false; });
})();
