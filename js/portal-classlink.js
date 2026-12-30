/* Class link + make-up class screens, shared by the teacher portal and the admin panel.
   - Set class link: pick a course, then use ONE of two ways (never both):
       (a) Shared link  - one link (Zoom / Meet / any https link) copied to every class of the course
       (b) Zoom auto    - Zoom credentials saved once; a Zoom meeting is created for every class automatically
   - Make-up class: pick a course, a date and a time; it uses the course's own link / Zoom and shows in its own colour.
   The admin first picks a teacher, then one of that teacher's courses. All saving goes through /api/admin/sessions (the server
   checks who may touch which course). Loads before portal-teacher-live.js and portal-admin-real.js. */
(function () {
  'use strict';
  const PX = window.PX, A = window.CHAUTH; if (!PX || !A) return;
  const { T, esc } = PX, UI = PX.ui, L = window.CH.L;
  const bn = () => CH.lang() === 'bn';
  const today = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);

  const api = async (path, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) { /* not json */ } return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };

  const ERR = {
    NO_CLASSES: ['এই কোর্সের কোনো আসন্ন ক্লাস নেই (কোর্সে শুরুর তারিখ, ক্লাসের দিন ও সময় আছে কিনা দেখুন)।', 'This course has no upcoming classes (check that it has a start date, class days and a time).'],
    ZOOM_NOT_CONFIGURED: ['Zoom এখনো কনফিগার করা নেই — নিচে Zoom-এর তিনটি তথ্য দিন।', 'Zoom is not set up yet — enter the three Zoom details below.'],
    ZOOM_AUTH: ['Zoom-এর তথ্য ঠিক নয় — Account ID, Client ID ও Secret মিলিয়ে দেখুন।', 'Zoom rejected the details — check the Account ID, Client ID and Secret.'],
    ZOOM_FAILED: ['Zoom মিটিং তৈরি করা যায়নি। একটু পরে আবার চেষ্টা করুন।', 'Could not create the Zoom meeting. Please try again shortly.'],
    HOLIDAY: ['ওই দিন ছুটি — ছুটির দিনে ক্লাস রাখা যায় না।', 'That day is a holiday — no class can be held on it.'],
    TIME_CONFLICT: ['এই সময়ে মেন্টরের আরেকটি ক্লাস আছে — অন্য সময় বেছে নিন।', 'The mentor already has a class at this time — pick another time.'],
    PAST_DATE: ['আজ বা ভবিষ্যতের তারিখ দিন।', 'Pick today or a future date.'],
    BAD_TIME: ['ক্লাসের সময় বাছুন।', 'Pick the class time.'],
    BAD_DATE: ['তারিখ দিন।', 'Enter a date.'],
    CLASSROOM_OFF: ['ছাত্র.com ক্লাসরুম এখনো চালু নেই।', 'The ছাত্র.com classroom is not switched on yet.'],
    BAD_URL: ['সঠিক লিংক দিন (https:// দিয়ে শুরু)।', 'Enter a valid link (starting with https://).'],
    FORBIDDEN: ['এই কোর্সে আপনার অনুমতি নেই।', 'You are not allowed to change this course.'],
  };
  const errText = (r) => { const c = r && r.j && r.j.code; if (c && ERR[c]) return T(ERR[c][0], ERR[c][1]); return r && r.status === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।', 'Could not complete. Please try again.'); };

  /* one state per screen: tid = chosen teacher (admin only), cid = chosen course */
  const mk = () => ({ tid: '', cid: '', loaded: false, loading: false, err: '', rows: [], link: { mode: '', url: '' }, zoom: null, busy: false, note: '' });
  const ST = { link: mk(), makeup: mk() };
  const reset = k => { Object.assign(ST[k], { loaded: false, loading: false, err: '', rows: [], link: { mode: '', url: '' }, zoom: null }); };
  const hashOk = () => /^#(t-(classlink|makeup)|a-classes)/.test(location.hash);
  const refresh = () => { if (PX.refresh && hashOk()) PX.refresh(); };

  const load = async (k, admin, tid) => {
    const s = ST[k]; if (s.loading || !s.cid) return; s.loading = true; s.err = '';
    const zq = '/api/admin/sessions?zoom=1' + (admin && tid ? '&teacher_id=' + encodeURIComponent(tid) : '');
    const [r, z] = await Promise.all([api('/api/admin/sessions?course_id=' + encodeURIComponent(s.cid)), api(zq)]);
    s.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { s.rows = r.j.sessions || []; s.link = (r.j.links && r.j.links[s.cid]) || { mode: '', url: '' }; s.video = (r.j.video && r.j.video[s.cid]) || null; s.loaded = true; }
    else s.err = r.status === 403 ? 'forbidden' : r.status === 401 ? 'login' : 'load';
    s.zoom = (z.status === 200 && z.j && z.j.ok) ? z.j : { configured: false };
    refresh();
  };

  /* course + (admin) teacher pickers. ctx = { admin, courses:[{id,title,teacher,...}], teachers:[{id,name}] } */
  const pickers = (k, ctx) => {
    const s = ST[k], admin = !!ctx.admin;
    const mine = admin ? ctx.courses.filter(c => c.teacher === s.tid) : ctx.courses;
    let h = '';
    if (admin) h += `<div class="fld half"><label>${T('১) মেন্টর বাছুন', '1) Pick a mentor')}</label><select data-cl="tid" data-k="${k}"><option value="">${T('— মেন্টর বাছুন —', '— pick a mentor —')}</option>${ctx.teachers.map(t => `<option value="${esc(t.id)}"${t.id === s.tid ? ' selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>`;
    if (!admin || s.tid) h += `<div class="fld half"><label>${admin ? T('২) কোর্স বাছুন', '2) Pick a course') : T('কোর্স বাছুন', 'Pick a course')}</label><select data-cl="cid" data-k="${k}"><option value="">${T('— কোর্স বাছুন —', '— pick a course —')}</option>${mine.map(c => `<option value="${esc(c.id)}"${c.id === s.cid ? ' selected' : ''}>${esc(L(c.title))}</option>`).join('')}</select></div>`;
    if (admin && s.tid && !mine.length) h += `<p class="soft">${T('এই মেন্টরের কোনো কোর্স নেই।', 'This mentor has no courses.')}</p>`;
    return `<div class="fgrid">${h}</div>`;
  };

  const courseOf = (k, ctx) => ctx.courses.find(c => c.id === ST[k].cid);

  const wait = () => `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
  const bad = () => `<div class="card adm-msg"><h3>${T('লোড করা যায়নি', 'Could not load')}</h3><p><button class="btn btn-o" type="button" data-cl="retry">${T('আবার চেষ্টা করুন', 'Try again')}</button></p></div>`;

  /* ---------------------------------------------------------------- Set class link */
  const linkView = ctx => {
    const k = 'link', s = ST[k], admin = !!ctx.admin;
    if (s.cid && !s.loaded && !s.err && !s.loading) setTimeout(() => load(k, admin, s.tid), 0);
    let out = UI.card(admin ? T('সেট ক্লাস লিংক', 'Set class link') : T('সেট ক্লাস লিংক', 'Set class link'),
      `<p class="soft">${admin ? T('প্রতিটি কোর্সের জন্য ক্লাসে ঢোকার উপায় একবার ঠিক করুন। দুটি উপায়ের মধ্যে একটিই চলবে — দুটো একসাথে নয়। ক্লাসের ১৫ মিনিট আগে স্টুডেন্টদের জন্য লিংক খুলে যায়।', 'Set how students join once per course. Only ONE of the two ways works at a time. The link opens for students 15 minutes before class.') : T('কোর্স বাছুন। ক্লাসরুমে চলা কোর্সে কিছু সেট করতে হয় না; নিজের লিংকে চলা কোর্সে লিংকটি একবার বসান। ক্লাসের ১৫ মিনিট আগে স্টুডেন্টদের জন্য খুলে যায়।', 'Pick a course. A course that runs in the classroom needs nothing set; for a course on your own link, paste the link once. It opens for students 15 minutes before the class.')}</p>` + pickers(k, ctx));
    if (!s.cid) return out;
    if (s.err) return out + bad();
    if (s.loading || !s.loaded) return out + wait();
    const c = courseOf(k, ctx), mode = s.link.mode, z = s.zoom || { configured: false };
    const upcoming = s.rows.filter(x => !x.makeup && x.status === 'scheduled' && x.date >= today()).length;
    const room = mode === 'shared' && /\/classroom\?c=/.test(s.link.url || '');   /* the shared link is this site's own classroom */
    const v = s.video || { mode: 'link', one: false, own: '' }, inRoom = room || v.mode === 'room';
    const state = inRoom && v.platform === 'zoom' && !room ? UI.chip(T('এখন চালু: Zoom', 'Active now: Zoom'), 'ok') : inRoom ? UI.chip(T('এখন চালু: ছাত্র.com ক্লাসরুম', 'Active now: ছাত্র.com classroom'), 'ok') : mode === 'zoom' ? UI.chip(T('এখন চালু: Zoom অটো', 'Active now: Zoom auto'), 'ok') : mode === 'shared' ? UI.chip(T('এখন চালু: ডিফল্ট ক্লাস লিংক', 'Active now: Default class link'), 'ok') : UI.chip(T('এখনো কিছু ঠিক করা হয়নি', 'Nothing set yet'), 'warn');
    out += `<div class="card"><p><b>${esc(c ? L(c.title) : s.cid)}</b> ${state}</p><p class="soft">${esc(ctx.when ? ctx.when(c) : '')}${upcoming ? ' · ' + T('আসন্ন ক্লাস: ', 'Upcoming classes: ') + upcoming : ''}</p></div>`;
    /* where this course's classes happen is decided by the admin's "Class settings" (server/video.js): v.mode is the answer */
    if (inRoom && v.platform === 'zoom' && !room) out += UI.card('Zoom ✓',
      `<ul class="soft cl-pts"><li>${T('এই কোর্সের ক্লাস Zoom-এ হয়। আপনাকে কোনো লিংক বসাতে হবে না।', 'Classes of this course are held on Zoom. You do not need to set any link.')}</li><li>${T('ক্লাস শুরুর ১৫ মিনিট আগে ড্যাশবোর্ড বা শিডিউলের বাটন চাপলেই Zoom খুলবে।', 'From 15 minutes before the class, the button on the dashboard or the schedule opens Zoom.')}</li><li>${T('শুধু এই কোর্সের মেন্টর, অ্যাডমিন আর যাঁরা কোর্সটি কিনেছেন তাঁরাই এই বাটন দিয়ে ঢুকতে পারেন।', 'Only the mentor of this course, the admins and the students who bought it can get in through this button.')}</li></ul>`
      + `<p class="lnk-f"><a class="btn btn-o btn-sm" href="/classroom?c=${encodeURIComponent(s.cid)}" target="_blank" rel="noopener" data-cl-room>${T('ক্লাস খুলুন', 'Open the class')}</a></p>`);
    else if (inRoom) out += UI.card(T('ছাত্র.com ক্লাসরুম', 'ছাত্র.com classroom') + ' ✓',
      `<ul class="soft cl-pts"><li>${T('এই কোর্সের ক্লাস এই ওয়েবসাইটের ভেতরেই হয়। আপনাকে কোনো লিংক বসাতে হবে না।', 'Classes of this course run inside this website. You do not need to set any link.')}</li><li>${T('ক্লাস শুরুর ১৫ মিনিট আগে ড্যাশবোর্ড বা শিডিউলের বাটন চাপলেই ক্লাসরুম খুলবে। কারও Zoom / Google Meet অ্যাকাউন্ট লাগে না।', 'From 15 minutes before the class, the button on the dashboard or the schedule opens the classroom. Nobody needs a Zoom / Google Meet account.')}</li><li>${T('শুধু এই কোর্সের মেন্টর, অ্যাডমিন আর যাঁরা কোর্সটি কিনেছেন তাঁরাই ঢুকতে পারেন।', 'Only the mentor of this course, the admins and the students who bought it can get in.')}</li></ul>`
      + `<p class="lnk-f"><a class="btn btn-o btn-sm" href="/classroom?c=${encodeURIComponent(s.cid)}" target="_blank" rel="noopener" data-cl-room>${T('ক্লাসরুম খুলুন', 'Open the classroom')}</a>${z.classroomTest ? `<a class="btn btn-o btn-sm" href="/classroom?c=test" target="_blank" rel="noopener">${T('টেস্ট রুমে ক্যামেরা ও মাইক দেখে নিন', 'Check camera and microphone in the test room')}</a>` : ''}</p>`);
    /* an admin can make ONE course differ from the site-wide setting */
    if (admin) out += UI.card(T('এই কোর্সের জন্য', 'For this course'),
      `<form data-cl-form="video" data-k="link" class="lnk-f"><select name="video" aria-label="${T('এই কোর্সের ক্লাস কোথায় হবে', 'Where this course\'s classes happen')}"><option value=""${!v.own ? ' selected' : ''}>${T('সাইটের সেটিং অনুযায়ী', 'Follow the site setting')} (${v.one ? T('১-টু-১', '1-to-1') : T('গ্রুপ', 'group')})</option><option value="room"${v.own === 'room' ? ' selected' : ''}>${T('সবসময় ছাত্র.com ক্লাসরুম', 'Always the ছাত্র.com classroom')}</option><option value="link"${v.own === 'link' ? ' selected' : ''}>${T('সবসময় মেন্টরের নিজের লিংক', 'Always the mentor\'s own link')}</option></select><button class="btn btn-p btn-sm" type="submit">${T('সেভ করুন', 'Save')}</button></form>`
      + `<p class="soft">${T('সাইটের সেটিং বদলাতে: অ্যাডমিন প্যানেল → ক্লাস সেটিংস।', 'To change the site setting: Admin panel → Class settings.')}</p><small class="err" data-cl-err="video" role="alert"></small>`);
    if (inRoom && !admin) return out;   /* nothing for the mentor to set */
    if (inRoom) out += `<p class="soft">${T('নিচের লিংক সেভ করা থাকে, কিন্তু ক্লাসরুম চালু থাকা অবস্থায় ব্যবহার হয় না।', 'A link saved below is kept, but it is not used while the classroom is on.')}</p>`;
    /* (a) shared link */
    out += UI.card((v.one ? T('Google Meet লিংক', 'Google Meet link') : T('ডিফল্ট ক্লাস লিংক', 'Default class link')) + (mode === 'shared' && !room ? ' ✓' : ''),
      `<ul class="soft cl-pts"><li>${T('যাঁরা নিজের Zoom / Google Meet-এর একটি স্থায়ী রুম বা লিংক দিয়ে সব ক্লাস নেন, তাঁদের জন্য।', 'For mentors who take every class in one fixed Zoom / Google Meet room or link.')}</li><li>${T('একটি লিংক এই কোর্সের সব আসন্ন ক্লাসে বসে যাবে; পরে বদলালে সবগুলোতে বদলে যাবে।', 'One link is copied to all upcoming classes of this course; changing it later changes them all.')}</li></ul>`
      + `<form data-cl-form="shared" data-k="link" class="lnk-f"><input type="url" name="url" value="${esc(mode === 'shared' && !room ? s.link.url : '')}" placeholder="${v.one ? 'https://meet.google.com/…' : 'https://zoom.us/j/… ' + T('বা', 'or') + ' https://meet.google.com/…'}" aria-label="${T('ক্লাস লিংক', 'Class link')}"><button class="btn btn-p btn-sm" type="submit">${mode === 'shared' && !room ? T('লিংক বদলান', 'Update link') : T('এই লিংক ব্যবহার করুন', 'Use this link')}</button></form>`
      + (mode === 'zoom' ? `<p class="soft">${T('সতর্কতা: সেভ করলে Zoom অটো বন্ধ হয়ে যাবে এবং এই লিংকটি সব আসন্ন ক্লাসে বসবে।', 'Note: saving turns Zoom auto off and puts this link on every upcoming class.')}</p>` : '')
      + `<small class="err" data-cl-err="shared" role="alert"></small>`);
    /* (b) zoom auto: for admins, and for a mentor whose course already uses it */
    if (admin || mode === 'zoom') out += UI.card(T('Zoom অটো', 'Zoom auto') + (mode === 'zoom' ? ' ✓' : ''),
      `<ul class="soft cl-pts"><li>${T('যাঁরা চান প্রতিটি ক্লাসের জন্য আলাদা Zoom মিটিং নিজে থেকেই তৈরি হোক — লিংক বসানোর ঝামেলা নেই।', 'For mentors who want a separate Zoom meeting created automatically for every class — no pasting links.')}</li><li>${T('একবার Zoom-এর তথ্য সেভ করলে এই কোর্সের সব ক্লাসে (পরে যোগ হওয়া ক্লাসেও) মিটিং তৈরি হবে।', 'Save your Zoom details once; every class of this course (including ones added later) gets its own meeting.')}</li></ul>`
      + `<form data-cl-form="zoom" data-k="link" class="fgrid">
          ${UI.fi({ name: 'account_id', label: 'Zoom Account ID', half: 1, val: z.account_id || '' })}
          ${UI.fi({ name: 'client_id', label: 'Client ID', half: 1, val: z.client_id || '' })}
          ${UI.fi({ name: 'client_secret', label: 'Client Secret', type: 'password', half: 1, ph: z.configured ? '•••••• (' + T('সেভ করা আছে', 'saved') + ')' : '' })}
          <div class="fld half" style="align-self:end">${z.configured ? UI.chip(T('Zoom কনফিগার করা আছে ✓', 'Zoom set up ✓'), 'ok') : UI.chip(T('Zoom কনফিগার করা নেই', 'Zoom not set up'), '')}</div>
          <div class="fld"><button class="btn btn-p btn-sm" type="submit">${mode === 'zoom' ? T('Zoom সেভ করে ক্লাসগুলো মিলিয়ে নিন', 'Save Zoom & refresh classes') : T('Zoom অটো চালু করুন', 'Turn on Zoom auto')}</button></div>
        </form>`
      + (mode === 'shared' ? `<p class="soft">${T('সতর্কতা: চালু করলে ডিফল্ট ক্লাস লিংক বন্ধ হয়ে যাবে এবং প্রতিটি ক্লাসে আলাদা Zoom মিটিং বসবে।', 'Note: turning this on switches the shared link off and gives each class its own Zoom meeting.')}</p>` : '')
      + `<small class="err" data-cl-err="zoom" role="alert"></small>`);
    return out;
  };

  /* ---------------------------------------------------------------- Make-up class */
  const makeupView = ctx => {
    const k = ctx.shared ? 'link' : 'makeup', s = ST[k], admin = !!ctx.admin;
    if (s.cid && !s.loaded && !s.err && !s.loading) setTimeout(() => load(k, admin, s.tid), 0);
    let out = UI.card(T('মেকআপ ক্লাস তৈরি', 'Create a make-up class'),
      `<p class="soft">${T('কোনো ক্লাস মিস হলে বা বাড়তি ক্লাস নিতে চাইলে এখান থেকে ঠিক করুন। এটি কোর্সের নিজের লিংক / Zoom ব্যবহার করবে, ক্যালেন্ডারে আলাদা রঙে দেখাবে, আর স্টুডেন্টদের জন্য সাধারণ ক্লাসের মতোই বাধ্যতামূলক (উপস্থিতি ও রিভিউ একই নিয়মে)।', 'Use this for a missed class or an extra class. It uses the course\'s own link / Zoom, shows in a different colour in the calendar, and is compulsory for students exactly like a regular class (same attendance and review rules).')}</p>` + (ctx.shared ? '' : pickers(k, ctx)));
    if (!s.cid) return out;
    if (s.err) return out + bad();
    if (s.loading || !s.loaded) return out + wait();
    const mode = s.link.mode;
    const hasLink = mode === 'zoom' || !!s.link.url;
    const how = mode === 'zoom' ? T('Zoom অটো — এই ক্লাসের জন্য আলাদা মিটিং তৈরি হবে', 'Zoom auto — a separate meeting will be created for this class')
      : mode === 'shared' ? T('ডিফল্ট ক্লাস লিংক — কোর্সের লিংকটিই বসবে', 'Default class link — the course link will be used') : '';
    if (!hasLink) out += `<div class="alert warn" style="margin-bottom:1rem"><div><b>${T('আগে ক্লাস লিংক ঠিক করুন', 'Set the class link first')}</b><p>${T('এই কোর্সে এখনো কোনো লিংক / Zoom ঠিক করা নেই। মেকআপ ক্লাস বানানো যাবে, কিন্তু আগে “সেট ক্লাস লিংক” থেকে লিংক দিন, নইলে স্টুডেন্টরা ঢুকতে পারবে না।', 'No link or Zoom is set for this course yet. You can still create the class, but set a link under “Set class link” first or students cannot join.')}</p></div></div>`;
    out += UI.card(T('মেকআপ ক্লাসের সময়', 'Make-up class time'),
      `<form data-cl-form="makeup" data-k="${k}" class="fgrid">
        ${UI.fi({ name: 'date', label: T('তারিখ', 'Date'), type: 'date', half: 1, min: today() })}
        ${UI.fi({ name: 'start_time', label: T('সময়', 'Time'), half: 1, opts: [['', T('— সময় বাছুন —', '— pick time —')]].concat(PX.timeSlots()) })}
        ${UI.fi({ name: 'duration_min', label: T('সময়কাল (মিনিট)', 'Duration (min)'), type: 'number', half: 1, val: 60, min: 15 })}
        ${UI.fi({ name: 'note', label: T('নোট (ঐচ্ছিক, যেমন: ১ম ক্লাসের মেকআপ)', 'Note (optional, e.g. makeup for class 1)'), half: 1 })}
        <div class="fld"><small class="soft">${esc(how)}</small><br><small class="err" data-cl-err="makeup" role="alert"></small><button class="btn btn-p btn-sm" type="submit">${T('মেকআপ ক্লাস নির্ধারণ করুন', 'Schedule make-up class')}</button></div>
      </form>`);
    const mu = s.rows.filter(x => x.makeup).sort((a, b) => String(a.date).localeCompare(String(b.date)));
    out += UI.card(T('এই কোর্সের মেকআপ ক্লাস', 'Make-up classes of this course'), mu.length ? UI.tbl([T('তারিখ', 'Date'), T('সময়', 'Time'), T('নোট', 'Note'), T('অবস্থা', 'Status'), ''], mu.map(x => [
      PX.fd(x.date), esc(PX.t24to12(x.start_time) || x.start_time || '—'), esc(x.title || '—'),
      x.status === 'cancelled' ? UI.chip(T('বাতিল', 'Cancelled'), 'bad') : x.date < today() ? UI.chip(T('হয়ে গেছে', 'Done'), 'ok') : UI.chip(T('আসন্ন', 'Upcoming'), 'info'),
      x.status === 'cancelled' || x.date < today() ? '' : `<button class="btn btn-o btn-sm danger" type="button" data-cl="mkcancel" data-id="${esc(x.id)}">${T('বাতিল', 'Cancel')}</button>`])) : UI.empty(T('এখনো কোনো মেকআপ ক্লাস নেই।', 'No make-up classes yet.')));
    return out;
  };

  /* admin: teacher -> course once, then the link cards, the make-up form and the class list of that course */
  const adminView = ctx => {
    ctx = Object.assign({}, ctx, { admin: true });
    const s = ST.link;
    let out = linkView(ctx);
    if (!s.cid || !s.loaded) return out;
    out += makeupView(Object.assign({}, ctx, { shared: true }));
    const rows = s.rows.slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
    out += UI.card(T('এই কোর্সের সব ক্লাস', 'All classes of this course'), rows.length ? UI.tbl([T('তারিখ', 'Date'), T('সময়', 'Time'), T('লিংক', 'Link'), T('অবস্থা', 'Status'), ''], rows.map(x => [
      PX.fd(x.date) + (x.makeup ? ' ' + UI.chip(T('মেকআপ', 'Make-up'), 'mk') : ''), esc(PX.t24to12(x.start_time) || x.start_time || '—'),
      x.join_url ? `<a href="${esc(x.join_url)}" target="_blank" rel="noopener">${T('লিংক', 'Link')}</a>` : (x.join_source === 'zoom' ? T('Zoom (তৈরি হচ্ছে)', 'Zoom (pending)') : '—'),
      x.status === 'cancelled' ? UI.chip(T('বাতিল', 'Cancelled'), 'bad') : x.date < today() ? UI.chip(T('হয়ে গেছে', 'Done'), 'ok') : x.date === today() ? UI.chip(T('আজ', 'Today'), 'warn') : UI.chip(T('আসন্ন', 'Upcoming'), 'info'),
      x.status === 'cancelled' || x.date < today() ? '' : `<button class="btn btn-o btn-sm danger" type="button" data-cl="cancel" data-id="${esc(x.id)}">${T('বাতিল', 'Cancel')}</button>`])) : UI.empty(T('কোনো ক্লাস নেই।', 'No classes yet.')));
    return out;
  };

  /* ---------------------------------------------------------------- events (shared by both portals) */
  const onPortal = () => A.user && (A.role === 'teacher' || A.role === 'admin') && hashOk();
  const OKM = (t) => { try { if (A.notify) A.notify(t, false); } catch (e) { /* ignore */ } };

  document.addEventListener('change', e => {
    if (!onPortal()) return;
    const el = e.target.closest && e.target.closest('[data-cl]'); if (!el) return;
    const k = el.dataset.k, s = ST[k]; if (!s) return;
    if (el.dataset.cl === 'tid') { s.tid = el.value; s.cid = ''; reset(k); refresh(); }
    else if (el.dataset.cl === 'cid') { s.cid = el.value; reset(k); refresh(); }
  });
  document.addEventListener('click', async e => {
    if (!onPortal()) return;
    const b = e.target.closest && e.target.closest('[data-cl]'); if (!b || b.tagName === 'SELECT') return;
    const k = /^#t-makeup/.test(location.hash) ? 'makeup' : 'link', s = ST[k];
    if (b.dataset.cl === 'cancel') {
      if (!window.confirm(T('এই ক্লাসটি বাতিল করবেন? স্টুডেন্টরা ক্লাসটি বাতিল দেখবে।', 'Cancel this class? Students will see it as cancelled.'))) return;
      b.disabled = true;
      const r = await api('/api/admin/sessions', { op: 'cancel', id: b.dataset.id });
      if (r.status === 200 && r.j && r.j.ok) { OKM(T('ক্লাস বাতিল হয়েছে।', 'Class cancelled.')); s.loaded = false; refresh(); } else { b.disabled = false; OKM(errText(r)); }
    }
    else if (b.dataset.cl === 'retry') { s.err = ''; s.loaded = false; refresh(); }
    else if (b.dataset.cl === 'mkcancel') {
      b.disabled = true;
      const r = await api('/api/admin/sessions', { op: 'cancel', id: b.dataset.id });
      if (r.status === 200 && r.j && r.j.ok) { OKM(T('মেকআপ ক্লাস বাতিল হয়েছে।', 'Make-up class cancelled.')); s.loaded = false; refresh(); } else { b.disabled = false; OKM(errText(r)); }
    }
  });
  document.addEventListener('submit', async e => {
    if (!onPortal()) return;
    const f = e.target.closest && e.target.closest('form[data-cl-form]'); if (!f) return;
    e.preventDefault();
    const kind = f.dataset.clForm, k = f.dataset.k || 'link', s = ST[k];
    const er = f.parentElement.querySelector('[data-cl-err="' + kind + '"]') || f.querySelector('[data-cl-err="' + kind + '"]'), btn = f.querySelector('button[type=submit]');
    const g = n => (f.elements[n] && f.elements[n].value || '').trim();
    const say = t => { if (er) er.textContent = t || ''; };
    say('');
    const admin = A.role === 'admin', tid = admin ? s.tid : '';
    if (btn) btn.disabled = true;
    let r;
    if (kind === 'video') {
      r = await api('/api/admin/video', { op: 'course', id: s.cid, video: g('video') });
      if (r.status === 200 && r.j && r.j.ok) OKM(T('সেভ হয়েছে।', 'Saved.'));
    } else if (kind === 'classroom') {
      r = await api('/api/admin/sessions', { op: 'setlink', course_id: s.cid, classroom: true });
      if (r.status === 200 && r.j && r.j.ok) OKM(T('ক্লাসরুম চালু হয়েছে। এই কোর্সের সব আসন্ন ক্লাস ওয়েবসাইটের ভেতরেই হবে।', 'The classroom is on. Every upcoming class of this course runs inside the website.'));
    } else if (kind === 'shared') {
      const url = g('url');
      if (!/^https:\/\/\S{4,}$/.test(url)) { say(T('সঠিক লিংক দিন (https:// দিয়ে শুরু)।', 'Enter a valid link (starting with https://).')); if (btn) btn.disabled = false; return; }
      r = await api('/api/admin/sessions', { op: 'setlink', course_id: s.cid, join_url: url });
      if (r.status === 200 && r.j && r.j.ok) OKM(T('ডিফল্ট ক্লাস লিংক সেভ হয়েছে। এই কোর্সের সব আসন্ন ক্লাসে এটি ব্যবহার হবে।', 'Default class link saved. Every upcoming class of this course will use it.'));
    } else if (kind === 'zoom') {
      const a = g('account_id'), c = g('client_id'), sec = g('client_secret');
      if (sec || a !== ((s.zoom && s.zoom.account_id) || '') || c !== ((s.zoom && s.zoom.client_id) || '')) {
        if (!a || !c) { say(T('Account ID ও Client ID দিন।', 'Enter the Account ID and Client ID.')); if (btn) btn.disabled = false; return; }
        const body = { op: 'zoomcfg', account_id: a, client_id: c }; if (sec) body.client_secret = sec; if (admin) body.teacher_id = tid;
        r = await api('/api/admin/sessions', body);
        if (!(r.status === 200 && r.j && r.j.ok)) { say(errText(r)); if (btn) btn.disabled = false; return; }
      }
      r = await api('/api/admin/sessions', { op: 'setmode', course_id: s.cid, mode: 'zoom' });
      if (r.status === 200 && r.j && r.j.ok) OKM(r.j.left ? T('Zoom অটো চালু হয়েছে। কিছু ক্লাসের মিটিং একটু পরে নিজে থেকেই তৈরি হবে।', 'Zoom auto is on. A few meetings will be created shortly by themselves.') : T('Zoom অটো চালু হয়েছে — প্রতিটি ক্লাসের জন্য আলাদা মিটিং তৈরি হয়েছে।', 'Zoom auto is on — every class now has its own meeting.'));
    } else {
      const date = g('date'), st = g('start_time');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { say(T('তারিখ দিন।', 'Enter a date.')); if (btn) btn.disabled = false; return; }
      if (!st) { say(T('ক্লাসের সময় বাছুন।', 'Pick the class time.')); if (btn) btn.disabled = false; return; }
      r = await api('/api/admin/sessions', { op: 'makeup', course_id: s.cid, date, start_time: st, duration_min: +g('duration_min') || 60, note: g('note') });
      if (r.status === 200 && r.j && r.j.ok) OKM(T('মেকআপ ক্লাস নির্ধারণ হয়েছে। ক্যালেন্ডারে আলাদা রঙে দেখাবে।', 'Make-up class scheduled. It shows in a different colour in the calendar.'));
    }
    if (btn) btn.disabled = false;
    if (r && r.status === 200 && r.j && r.j.ok) { s.loaded = false; ST.link.loaded = false; ST.makeup.loaded = false; if (window.PX && PX.classLink && PX.classLink.onChange) PX.classLink.onChange(); refresh(); }
    else say(errText(r));
  });
  window.addEventListener('chauth', () => { reset('link'); reset('makeup'); ST.link.tid = ST.link.cid = ST.makeup.tid = ST.makeup.cid = ''; });

  PX.classLink = { linkView, makeupView, adminView, errText, onChange: null };
})();
