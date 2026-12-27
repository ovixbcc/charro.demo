/* Webinars in the portals.
     PX.webAdmin()  -> admin panel → Webinars: make and change the webinar cards (title, date and time, host mentor, Meet / Zoom link),
                       see everyone who registered (name, phone, e-mail, district), download the list, send the joining link now.
     PX.webMentor() -> mentor portal → Webinars: the mentor's own webinars, the link, how many registered and their NAMES only.
   Server: /api/admin/webinars (super and academic), /api/me?webhost=1. Rules in server/webinar.js. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const PX = window.PX, UI = PX.ui;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const hereA = () => /^#a-webinars/.test(location.hash), hereT = () => /^#t-webinars/.test(location.hash);
  const call = async (path, body) => {
    try {
      const tk = await A.token(); if (!tk) return { status: 401, j: null };
      const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: Object.assign({ Authorization: 'Bearer ' + tk }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
      return { status: r.status, j: await r.json().catch(() => null) };
    } catch (e) { return { status: 0, j: null }; }
  };
  const ERR = {
    BAD_TITLE: ['ওয়েবিনারের নাম লিখুন (কমপক্ষে ৪ অক্ষর)।', 'Please write the webinar title (at least 4 letters).'],
    BAD_TIME: ['তারিখ ও সময় ঠিকভাবে দিন।', 'Please set the date and the time.'],
    IN_PAST: ['এই সময়টি পার হয়ে গেছে। ভবিষ্যতের তারিখ ও সময় দিন।', 'That time has already passed. Choose a date and time in the future.'],
    BAD_DURATION: ['সময়কাল ১৫ থেকে ৪৮০ মিনিটের মধ্যে দিন।', 'The length must be between 15 and 480 minutes.'],
    BAD_MAILMIN: ['লিংক কত মিনিট আগে যাবে: ৫ থেকে ২৮৮০ এর মধ্যে দিন।', 'Minutes before the start for the link e-mail: between 5 and 2880.'],
    BAD_LINK: ['Google Meet বা Zoom-এর পুরো লিংক দিন (https://meet.google.com/… অথবা https://…zoom.us/…)।', 'Paste the full Google Meet or Zoom link (https://meet.google.com/… or https://…zoom.us/…).'],
    NEEDS_THUMB: ['ওয়েবিনারের থাম্বনেইল ছবি দিন (বাধ্যতামূলক)।', 'Add the webinar thumbnail picture (required).'],
    BAD_THUMB: ['ছবিটি নেওয়া গেল না। JPG, PNG বা WebP ছবি দিন।', 'That picture could not be used. Choose a JPG, PNG or WebP picture.'],
    LOCKED: ['অনুমোদিত ওয়েবিনার আপনি বদলাতে পারবেন না। পরিবর্তন দরকার হলে সাপোর্টে জানান।', 'An approved webinar cannot be changed by you. Tell Support if it needs a change.'],
    REASON_REQUIRED: ['বাতিলের কারণ লিখুন (কমপক্ষে ৫ অক্ষর)।', 'Write the reason for rejecting (at least 5 letters).'],
    ALREADY_DECIDED: ['এই ওয়েবিনারের সিদ্ধান্ত আগেই হয়ে গেছে।', 'This webinar has already been decided.'],
    NOT_APPROVED: ['ওয়েবিনারটি এখনো অনুমোদিত নয়।', 'This webinar is not approved yet.'],
    NOT_MENTOR: ['এই কাজটি শুধু মেন্টরদের জন্য।', 'This is for mentors only.'],
    BAD_MENTOR: ['তালিকা থেকে একজন মেন্টর বেছে নিন।', 'Please choose a mentor from the list.'],
    CANCELLED: ['এই ওয়েবিনারটি বাতিল করা আছে।', 'This webinar is cancelled.'],
    MAIL_OFF: ['এই সাইটে ইমেইল পাঠানো চালু নেই।', 'E-mail sending is not set up on this site.'],
    NOT_FOUND: ['ওয়েবিনারটি পাওয়া যায়নি।', 'That webinar was not found.'],
    VIEW_ONLY: ['“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.'],
  };
  const errText = c => (ERR[c] ? T(ERR[c][0], ERR[c][1]) : T('এখন করা গেল না। আবার চেষ্টা করুন।', 'That did not work. Please try again.'));
  const when = w => { const d = new Date(w.start), o = { timeZone: 'Asia/Dhaka' }, loc = T('bn-BD', 'en-GB');
    return d.toLocaleDateString(loc, Object.assign({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }, o)) + ' · ' + d.toLocaleTimeString(T('bn-BD', 'en-US'), Object.assign({ hour: 'numeric', minute: '2-digit', hour12: true }, o)); };
  const stamp = iso => (iso ? new Date(iso).toLocaleString(T('bn-BD', 'en-GB'), { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : '');
  const chip = w => (w.status === 'pending' ? UI.chip(T('অনুমোদনের অপেক্ষায়', 'Waiting for approval'), 'warn') : w.status === 'rejected' ? UI.chip(T('অনুমোদিত হয়নি', 'Not approved'), 'bad') : w.status === 'cancelled' ? UI.chip(T('বাতিল', 'Cancelled'), 'bad') : w.over ? UI.chip(T('শেষ', 'Over'), '') : w.state === 'live' ? UI.chip(T('এখন চলছে', 'Live now'), 'bad') : w.status === 'closed' ? UI.chip(T('রেজিস্ট্রেশন বন্ধ', 'Registration closed'), 'warn') : UI.chip(T('রেজিস্ট্রেশন চলছে', 'Open'), 'ok'));

  /* the thumbnail box of a webinar form: the picture is made smaller in the browser and kept in a hidden field until the form is saved */
  const thumbPick = cur => `<div class="wide"><small style="display:block;margin-bottom:.3rem">${T('ওয়েবিনারের থাম্বনেইল', 'Webinar thumbnail')} <b class="rq">*</b></small><div class="wbp-pick"><img class="wbp-thumb" data-wbthp ${cur ? `src="${esc(cur)}"` : 'hidden'} alt="">
      <div><label class="btn btn-o btn-sm upl">${T('ছবি বাছুন', 'Choose picture')}<input type="file" accept="image/png,image/jpeg,image/webp" data-wbthumb hidden></label>
        <small class="soft">${T('আড়াআড়ি ছবি (১৬:৯), যেমন ১২০০×৬৭৫। এই ছবিটিই ওয়েবিনারের পেজে আর লিংক শেয়ার করলে দেখাবে।', 'A wide picture (16:9), e.g. 1200×675. This is the picture shown on the webinar page and when its link is shared.')}</small>
        <small class="err" data-wbthe role="alert"></small><input type="hidden" name="thumb" value=""></div></div></div>`;
  document.addEventListener('change', e => {
    const el = e.target.closest && e.target.closest('[data-wbthumb]'); if (!el) return;
    const f = el.files[0], box = el.closest('.wbp-pick'), er = box.querySelector('[data-wbthe]'); if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > 12 * 1048576) { el.value = ''; er.textContent = T('১২ এমবির মধ্যে JPG, PNG বা WebP ছবি দিন।', 'Choose a JPG, PNG or WebP picture under 12 MB.'); return; }
    er.textContent = '';
    PX.shrink(f, { side: 1200, limit: 480000 }).then(url => { box.querySelector('input[name=thumb]').value = url; const im = box.querySelector('[data-wbthp]'); im.src = url; im.hidden = false; },
      () => { el.value = ''; er.textContent = T('ছবিটি পড়া যায়নি; অন্য ছবি দিন।', 'Could not read this picture; choose another.'); });
  });
  const pageLink = w => (w.status === 'open' || w.status === 'closed' ? `<small>${T('পেজ', 'Page')}: <a href="${esc(w.path)}" target="_blank" rel="noopener">${esc(location.origin + w.path)}</a> <button type="button" class="btn btn-o btn-sm" data-wbcopy="${esc(location.origin + w.path)}">${T('লিংক কপি', 'Copy link')}</button></small>` : '');
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-wbcopy]'); if (!b) return; const u = b.getAttribute('data-wbcopy'), ok = () => { b.textContent = T('কপি হয়েছে ✓', 'Copied ✓'); setTimeout(() => { b.textContent = T('লিংক কপি', 'Copy link'); }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, ok); else ok(); });

  /* ================= admin ================= */
  const D = { loaded: false, loading: false, err: '', rows: [], mentors: [], msg: '', edit: '', open: '', regs: null, del: '', mailing: '', mailNote: {}, rej: '' };
  const load = async () => {
    if (D.loading) return; D.loading = true; D.err = '';
    const r = await call('/api/admin/webinars'); D.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { D.rows = r.j.rows || []; D.mentors = r.j.mentors || []; D.room = r.j.room === true; D.loaded = true; }
    else D.err = r.status === 403 ? T('এই অংশে প্রবেশাধিকার নেই।', 'No access to this section.') : errText(r.j && r.j.code);
    if (hereA()) PX.refresh();
  };
  const loadRegs = async id => {
    D.regs = null; const r = await call('/api/admin/webinars?regs=' + encodeURIComponent(id));
    if (D.open !== id) return;
    D.regs = r.status === 200 && r.j && r.j.ok ? r.j : { err: errText(r.j && r.j.code) };
    if (hereA()) PX.refresh();
  };
  const fld = (name, label, html, wide) => `<label class="tfl${wide ? ' wide' : ''}"><small>${label}</small>${html}</label>`;
  const formCard = () => {
    const w = D.edit === 'new' ? { title: '', desc: '', date: '', time: '20:00', dur: 60, mentor: '', link: '', mailMin: 60, status: 'open' } : D.rows.find(x => x.id === D.edit);
    if (!w) return '';
    const isNew = D.edit === 'new';
    return UI.card(isNew ? T('নতুন ওয়েবিনার', 'New webinar') : T('ওয়েবিনার এডিট', 'Edit webinar'), `<form class="wbp-form" data-wbf="${esc(isNew ? '' : w.id)}" novalidate>
      ${fld('title', T('ওয়েবিনারের নাম', 'Webinar title'), `<input name="title" maxlength="140" required value="${esc(w.title)}" placeholder="${T('যেমন: এসএসসি ২০২৭ পদার্থবিজ্ঞান প্রস্তুতির রোডম্যাপ', 'e.g. SSC 2027 Physics: a preparation roadmap')}">`, true)}
      ${fld('desc', T('সংক্ষিপ্ত বর্ণনা (ঐচ্ছিক)', 'Short description (optional)'), `<textarea name="desc" maxlength="1200" placeholder="${T('কী শেখানো হবে, কাদের জন্য', 'What it covers and who it is for')}">${esc(w.desc || '')}</textarea>`, true)}
      ${thumbPick(w.thumb)}
      ${fld('date', T('তারিখ', 'Date'), `<input type="date" name="date" required value="${esc(w.date)}">`)}
      ${fld('time', T('সময় (বাংলাদেশ সময়)', 'Time (Bangladesh time)'), `<input type="time" name="time" required value="${esc(w.time)}">`)}
      ${fld('dur', T('সময়কাল (মিনিট)', 'Length (minutes)'), `<input type="number" name="dur" min="15" max="480" step="5" required value="${esc(w.dur)}">`)}
      ${fld('mentor', T('মেন্টর (হোস্ট)', 'Mentor (host)'), `<select name="mentor" required><option value="">${T('মেন্টর বেছে নিন', 'Choose a mentor')}</option>${D.mentors.map(m => `<option value="${esc(m.id)}"${w.mentor === m.id ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`)}
      ${D.room ? fld('link', T('Google Meet বা Zoom লিংক (ঐচ্ছিক)', 'Google Meet or Zoom link (optional)'), `<input name="link" type="url" maxlength="500" value="${esc(w.link || '')}" placeholder="${T('খালি রাখুন', 'Leave empty')}"><small class="soft">${T('খালি রাখলে ওয়েবিনারটি ছাত্র.com ক্লাসরুমে (এই সাইটের ভেতরে) হবে। শুধু এই একটি ওয়েবিনার Meet / Zoom-এ নিতে চাইলে লিংক দিন।', 'Left empty, the webinar runs in the ছাত্র.com classroom (inside this site). Paste a link only to hold this one webinar on Meet / Zoom.')}</small>`, true) : fld('link', T('Google Meet বা Zoom লিংক', 'Google Meet or Zoom link'), `<input name="link" type="url" maxlength="500" required value="${esc(w.link || '')}" placeholder="https://meet.google.com/abc-defg-hij">`, true)}
      ${fld('mailMin', T('শুরুর কত মিনিট আগে লিংক ইমেইলে যাবে', 'E-mail the link this many minutes before the start'), `<input type="number" name="mailMin" min="5" max="2880" step="5" required value="${esc(w.mailMin || 60)}">`)}
      ${w.status === 'pending' || w.status === 'rejected' ? '<input type="hidden" name="status" value="">' : fld('status', T('অবস্থা', 'Status'), `<select name="status"><option value="open"${w.status === 'open' ? ' selected' : ''}>${T('রেজিস্ট্রেশন চলছে', 'Open for registration')}</option><option value="closed"${w.status === 'closed' ? ' selected' : ''}>${T('রেজিস্ট্রেশন বন্ধ', 'Registration closed')}</option><option value="cancelled"${w.status === 'cancelled' ? ' selected' : ''}>${T('বাতিল', 'Cancelled')}</option></select>`)}
      <p class="err wide" data-wbmsg role="alert">${esc(D.msg)}</p>
      <div class="wide" style="display:flex;gap:.5rem;flex-wrap:wrap"><button type="submit" class="btn btn-p">${isNew ? T('ওয়েবিনার তৈরি করুন', 'Create webinar') : T('সেভ করুন', 'Save')}</button><button type="button" class="btn btn-o" data-wba="cancel">${T('থাক', 'Cancel')}</button></div>
      <p class="soft wide">${T('লিংকটি ওয়েবসাইটে কখনো প্রকাশ্যে দেখানো হয় না। যারা রেজিস্ট্রেশন করেছেন তাঁরা নির্দিষ্ট সময়ে ইমেইলে লিংক পান, তখন থেকে নিজের পাতায়ও দেখেন। তারিখ, সময় বা লিংক বদলালে সবাইকে আবার ইমেইল যাবে।', 'The link is never shown publicly on the website. Registered people get it by e-mail at the set time and then also see it on their own page. If you change the date, time or link, everyone is e-mailed again.')}</p>
    </form>`);
  };
  const csv = () => {
    const d = D.regs; if (!d || !d.regs) return;
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Name', 'Phone', 'E-mail', 'District', 'Registered at', 'Link e-mailed at']].concat(d.regs.map(r => [r.name, r.phone, r.email, r.district, r.at, r.mailed]));
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'webinar-' + d.id + '-registrations.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const regsBox = w => {
    const d = D.regs; if (!d) return `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`;
    if (d.err) return `<p class="err">${esc(d.err)}</p>`;
    if (!d.regs.length) return UI.empty(T('এখনো কেউ রেজিস্ট্রেশন করেনি।', 'Nobody has registered yet.'));
    return `<div style="display:flex;gap:.5rem;flex-wrap:wrap;justify-content:space-between;align-items:center;margin-bottom:.6rem"><b>${n(d.regs.length)} ${T('জন রেজিস্ট্রেশন করেছেন', 'registered')}</b><button type="button" class="btn btn-o btn-sm" data-wba="csv">${T('তালিকা ডাউনলোড (CSV)', 'Download list (CSV)')}</button></div>`
      + UI.tbl([T('নাম', 'Name'), T('ফোন', 'Phone'), T('ইমেইল', 'E-mail'), T('জেলা', 'District'), T('রেজিস্ট্রেশন', 'Registered'), T('লিংক ইমেইল', 'Link e-mailed')],
        d.regs.map(r => [`${r.avatar ? `<img class="wbp-av" src="${esc(r.avatar)}" alt="" referrerpolicy="no-referrer">` : ''}<b>${esc(r.name)}</b>`, esc(r.phone), esc(r.email), esc(r.district), esc(stamp(r.at)), r.mailed ? esc(stamp(r.mailed)) : `<small class="soft">${T('এখনো যায়নি', 'Not yet')}</small>`]));
  };
  const row = w => {
    const left = w.regs - (w.mailed || 0), note = D.mailNote[w.id];
    return `<div class="wbp-row" data-wbrow="${esc(w.id)}"><div>${w.thumb ? `<img class="wbp-thumb" src="${esc(w.thumb)}" alt="" loading="lazy">` : ''}<h4>${esc(w.title)}</h4>${pageLink(w)}${w.status === 'rejected' && w.reason ? `<small class="err">${T('কারণ', 'Reason')}: ${esc(w.reason)}</small>` : ''}<small>${esc(when(w))} · ${n(w.dur)} ${T('মিনিট', 'min')}</small><small>${T('মেন্টর', 'Mentor')}: <b>${esc(w.mentorName || '—')}</b></small><small>${T('লিংক', 'Link')}: ${w.link ? `<a href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">${esc(w.link)}</a>` : T('ছাত্র.com ক্লাসরুম', 'ছাত্র.com classroom')}</small></div>
      <div>${chip(w)}<small><b>${n(w.regs)}</b> ${T('জন রেজিস্ট্রেশন', 'registered')}</small><small>${T('লিংক ইমেইল গেছে', 'Link e-mailed to')}: <b>${n(w.mailed || 0)}</b>${left > 0 ? ' · ' + T('বাকি', 'left') + ' ' + n(left) : ''}</small><small>${T('লিংক যাবে শুরুর', 'Link goes')} ${n(w.mailMin)} ${T('মিনিট আগে', 'min before the start')}</small></div>
      <div class="wbp-acts"><button type="button" class="btn btn-o btn-sm" data-wba="regs" data-id="${esc(w.id)}" aria-expanded="${D.open === w.id}">${D.open === w.id ? T('তালিকা বন্ধ করুন', 'Hide list') : T('কারা রেজিস্ট্রেশন করেছে', 'Who registered')}</button>
        ${w.status === 'rejected' && !w.over ? `<button type="button" class="btn btn-p btn-sm" data-wba="approve" data-id="${esc(w.id)}">${T('অনুমোদন দিন', 'Approve')}</button>` : ''}
        ${w.over || w.status === 'cancelled' ? '' : `<button type="button" class="btn btn-o btn-sm" data-wba="edit" data-id="${esc(w.id)}">✎ ${T('এডিট', 'Edit')}</button>`}
        ${!w.over && (w.status === 'open' || w.status === 'closed') && w.regs > 0 ? `<button type="button" class="btn btn-p btn-sm" data-wba="mail" data-id="${esc(w.id)}"${D.mailing ? ' disabled' : ''}>${D.mailing === w.id ? T('পাঠানো হচ্ছে…', 'Sending…') : D.mailAsk === w.id ? T('নিশ্চিত? আবার চাপুন', 'Sure? Press again') : T('এখনই লিংক ইমেইল করুন', 'E-mail the link now')}</button>` : ''}
        <button type="button" class="btn btn-o btn-sm" data-wba="del" data-id="${esc(w.id)}">${D.del === w.id ? T('নিশ্চিত? আবার চাপুন', 'Sure? Press again') : T('মুছুন', 'Delete')}</button></div>
      ${note ? `<p class="${note.bad ? 'err' : 'soft'}" style="grid-column:1/-1;margin:0" role="status">${esc(note.t)}</p>` : ''}
      ${D.open === w.id ? `<div class="wbp-det">${regsBox(w)}</div>` : ''}</div>`;
  };
  PX.webAdmin = () => {
    if (!D.loaded && !D.err) { load(); return UI.card(T('ওয়েবিনার', 'Webinars'), `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`); }
    if (D.err) return UI.card(T('ওয়েবিনার', 'Webinars'), `<p class="err">${esc(D.err)}</p><button type="button" class="btn btn-o btn-sm" data-wba="reload">${T('আবার চেষ্টা', 'Try again')}</button>`);
    const waiting = D.rows.filter(w => w.status === 'pending'), coming = D.rows.filter(w => !w.over && (w.status === 'open' || w.status === 'closed')), past = D.rows.filter(w => w.status !== 'pending' && (w.over || w.status === 'cancelled' || w.status === 'rejected'));
    const pend = waiting.length ? UI.card(T('অনুমোদনের অপেক্ষায়', 'Waiting for approval') + ' (' + n(waiting.length) + ')', waiting.map(w => `<div class="wbp-pend" data-wbpend="${esc(w.id)}">${w.thumb ? `<img class="wbp-thumb" src="${esc(w.thumb)}" alt="">` : '<span></span>'}<div><h4>${esc(w.title)}</h4>
        <small>${T('মেন্টর', 'Mentor')}: <b>${esc(w.mentorName || '—')}</b> · ${esc(when(w))} · ${n(w.dur)} ${T('মিনিট', 'min')}</small><small>${T('লিংক', 'Link')}: <a href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">${esc(w.link)}</a></small>${w.desc ? `<small>${esc(w.desc)}</small>` : ''}
        ${w.over ? `<small class="err">${T('সময় পার হয়ে গেছে; অনুমোদন দেওয়া যাবে না।', 'The time has passed; it cannot be approved.')}</small>` : ''}
        ${D.rej === w.id ? `<textarea data-wbreason maxlength="400" placeholder="${T('কেন অনুমোদন দেওয়া হলো না (মেন্টরকে জানানো হবে)', 'Why it is not approved (the mentor is told)')}"></textarea>` : ''}
        <div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.5rem">${D.rej === w.id ? `<button type="button" class="btn btn-p btn-sm" data-wba="reject" data-id="${esc(w.id)}">${T('বাতিল নিশ্চিত করুন', 'Confirm rejection')}</button><button type="button" class="btn btn-o btn-sm" data-wba="rejcancel">${T('থাক', 'Cancel')}</button>`
          : `${w.over ? '' : `<button type="button" class="btn btn-p btn-sm" data-wba="approve" data-id="${esc(w.id)}">✓ ${T('অনুমোদন দিয়ে লাইভ করুন', 'Approve and make live')}</button>`}<button type="button" class="btn btn-o btn-sm" data-wba="edit" data-id="${esc(w.id)}">✎ ${T('এডিট', 'Edit')}</button><button type="button" class="btn btn-o btn-sm" data-wba="rejask" data-id="${esc(w.id)}">${T('অনুমোদন নয়', 'Reject')}</button>`}</div>
        ${D.mailNote[w.id] ? `<p class="err" style="margin:.4rem 0 0">${esc(D.mailNote[w.id].t)}</p>` : ''}</div></div>`).join('')) : '';
    const kp = `<div class="kpis">${UI.kpi(T('আসন্ন ওয়েবিনার', 'Coming webinars'), n(coming.length), '', 'ok')}${UI.kpi(T('তাদের রেজিস্ট্রেশন', 'Their registrations'), n(coming.reduce((a, w) => a + w.regs, 0)))}${UI.kpi(T('শেষ হওয়া', 'Finished'), n(past.length))}${UI.kpi(T('মোট রেজিস্ট্রেশন', 'All registrations'), n(D.rows.reduce((a, w) => a + w.regs, 0)))}</div>`;
    const top = D.edit ? formCard() : `<p><button type="button" class="btn btn-p" data-wba="new">＋ ${T('নতুন ওয়েবিনার তৈরি করুন', 'Create a webinar')}</button></p>`;
    return kp + top + pend
      + UI.card(T('আসন্ন ওয়েবিনার', 'Coming webinars'), coming.length ? coming.slice().reverse().map(row).join('') : UI.empty(T('কোনো আসন্ন ওয়েবিনার নেই। উপরের বাটন চেপে একটি তৈরি করুন।', 'No coming webinar. Press the button above to create one.')))
      + (past.length ? UI.card(T('শেষ হওয়া, বাতিল ও অননুমোদিত', 'Finished, cancelled and not approved'), past.map(row).join('')) : '')
      + `<p class="soft">${T('ওয়েবিনারের পেজ: ', 'Webinar page: ')}<b>${esc(location.origin)}/webinars</b> · ${T('মেন্টর নিজের পোর্টালে শুধু রেজিস্ট্রেশনকারীদের নাম দেখেন; ফোন, ইমেইল ও জেলা শুধু অ্যাডমিন দেখেন।', 'A mentor sees only the names of those registered in their portal; phone, e-mail and district are for admins only.')}</p>`;
  };
  const sendAll = async id => {
    D.mailing = id; D.mailAsk = ''; D.mailNote[id] = { t: T('পাঠানো হচ্ছে…', 'Sending…') }; PX.refresh();
    let sent = 0, bad = '';
    for (let i = 0; i < 60; i++) {
      const r = await call('/api/admin/webinars', { op: 'mail', id });
      if (!(r.status === 200 && r.j && r.j.ok)) { bad = errText(r.j && r.j.code); break; }
      sent += r.j.sent || 0;
      if (!(r.j.left > 0)) break;
      if (!r.j.sent) { bad = T('কয়েকটি ইমেইল যায়নি (' + r.j.left + 'টি বাকি)। কিছুক্ষণ পরে আবার চেষ্টা করুন।', 'Some e-mails did not go (' + r.j.left + ' left). Try again in a little while.'); break; }
      D.mailNote[id] = { t: T('পাঠানো হচ্ছে… ', 'Sending… ') + sent }; if (hereA()) PX.refresh();
    }
    D.mailing = ''; D.mailNote[id] = bad ? { t: (sent ? T('গেছে: ', 'Sent: ') + sent + '. ' : '') + bad, bad: true } : { t: sent ? T('লিংক ইমেইল গেছে: ', 'Link e-mailed to: ') + sent + T(' জন', '') : T('সবাই আগেই লিংক পেয়েছেন। নতুন কাউকে পাঠানোর নেই।', 'Everyone already has the link. Nobody new to send to.') };
    D.loaded = false; await load();
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-wba]'); if (!b) return;
    const a = b.getAttribute('data-wba'), id = b.getAttribute('data-id') || '';
    if (a === 'reload') { D.err = ''; D.loaded = false; PX.refresh(); return; }
    if (a === 'new') { D.edit = 'new'; D.msg = ''; PX.refresh(); return; }
    if (a === 'edit') { D.edit = id; D.msg = ''; PX.refresh(); window.scrollTo(0, 0); return; }
    if (a === 'cancel') { D.edit = ''; D.msg = ''; PX.refresh(); return; }
    if (a === 'regs') { if (D.open === id) { D.open = ''; D.regs = null; PX.refresh(); } else { D.open = id; D.regs = null; PX.refresh(); loadRegs(id); } return; }
    if (a === 'csv') { csv(); return; }
    if (a === 'rejask') { D.rej = id; PX.refresh(); const ta = document.querySelector('[data-wbreason]'); if (ta) ta.focus(); return; }
    if (a === 'rejcancel') { D.rej = ''; PX.refresh(); return; }
    if (a === 'approve' || a === 'reject') {
      const reason = a === 'reject' ? ((document.querySelector('[data-wbreason]') || {}).value || '').trim() : '';
      b.disabled = true; const r = await call('/api/admin/webinars', { op: 'decide', id, what: a, reason });
      if (r.status === 200 && r.j && r.j.ok) { D.rej = ''; delete D.mailNote[id]; if (PX.toast) PX.toast(a === 'approve' ? T('ওয়েবিনার এখন লাইভ', 'The webinar is live now') : T('মেন্টরকে জানানো হয়েছে', 'The mentor has been told')); D.loaded = false; load(); return; }
      b.disabled = false; D.mailNote[id] = { t: errText(r.j && r.j.code), bad: true }; const keep = reason; PX.refresh(); const ta = document.querySelector('[data-wbreason]'); if (ta) ta.value = keep; return;
    }
    if (a === 'mail') { if (D.mailing) return; if (D.mailAsk !== id) { D.mailAsk = id; PX.refresh(); setTimeout(() => { if (D.mailAsk === id) { D.mailAsk = ''; if (hereA()) PX.refresh(); } }, 6000); return; } sendAll(id); return; }
    if (a === 'del') {
      if (D.del !== id) { D.del = id; PX.refresh(); setTimeout(() => { if (D.del === id) { D.del = ''; if (hereA()) PX.refresh(); } }, 6000); return; }
      D.del = ''; const r = await call('/api/admin/webinars', { op: 'delete', id });
      if (!(r.status === 200 && r.j && r.j.ok)) D.mailNote[id] = { t: errText(r.j && r.j.code), bad: true };
      D.loaded = false; load();
    }
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest && e.target.closest('form[data-wbf]'); if (!f) return;
    e.preventDefault();
    const v = f.elements, body = { op: 'save', id: f.getAttribute('data-wbf') || undefined, title: v.title.value.trim(), desc: v.desc.value.trim(), date: v.date.value, time: v.time.value, dur: v.dur.value, mentor: v.mentor.value, link: v.link.value.trim(), mailMin: v.mailMin.value, status: v.status.value || undefined, thumb: v.thumb.value || undefined };
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const r = await call('/api/admin/webinars', body);
    if (r.status === 200 && r.j && r.j.ok) { D.edit = ''; D.msg = ''; D.loaded = false; if (PX.toast) PX.toast(T('সেভ হয়েছে', 'Saved')); load(); return; }
    btn.disabled = false; D.msg = errText(r.j && r.j.code); const m = f.querySelector('[data-wbmsg]'); if (m) m.textContent = D.msg;   /* what was typed stays in the form */
  });

  /* ================= mentor ================= */
  const M = { loaded: false, loading: false, err: '', rows: [], open: '', edit: '', msg: '' };
  const loadM = async () => {
    if (M.loading) return; M.loading = true; M.err = '';
    const r = await call('/api/me?webhost=1'); M.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { M.rows = r.j.webinars || []; M.room = r.j.room === true; M.loaded = true; } else M.err = errText(r.j && r.j.code);
    if (hereT() || /^#t-home/.test(location.hash)) PX.refresh();
  };
  /* the webinars this mentor hosts, for the dashboard's list of classes to start (loads them the first time it is asked) */
  PX.webMine = () => { if (!M.loaded && !M.err && !M.loading) setTimeout(loadM, 0); return { loaded: M.loaded, rows: M.rows || [] }; };
  const mForm = () => {
    const w = M.edit === 'new' ? { title: '', desc: '', date: '', time: '20:00', dur: 60, link: '', thumb: '' } : M.rows.find(x => x.id === M.edit);
    if (!w) return '';
    return UI.card(M.edit === 'new' ? T('নতুন ওয়েবিনার', 'New webinar') : T('ওয়েবিনার ঠিক করুন', 'Correct the webinar'), `<form class="wbp-form" data-wbmf="${esc(M.edit === 'new' ? '' : w.id)}" novalidate>
      ${fld('title', T('ওয়েবিনারের নাম', 'Webinar title'), `<input name="title" maxlength="140" required value="${esc(w.title)}" placeholder="${T('যেমন: এসএসসি ২০২৭ পদার্থবিজ্ঞান প্রস্তুতির রোডম্যাপ', 'e.g. SSC 2027 Physics: a preparation roadmap')}">`, true)}
      ${fld('desc', T('সংক্ষিপ্ত বর্ণনা', 'Short description'), `<textarea name="desc" maxlength="1200" placeholder="${T('কী শেখানো হবে, কাদের জন্য', 'What it covers and who it is for')}">${esc(w.desc || '')}</textarea>`, true)}
      ${thumbPick(w.thumb)}
      ${fld('date', T('তারিখ', 'Date'), `<input type="date" name="date" required value="${esc(w.date)}">`)}
      ${fld('time', T('সময় (বাংলাদেশ সময়)', 'Time (Bangladesh time)'), `<input type="time" name="time" required value="${esc(w.time)}">`)}
      ${fld('dur', T('সময়কাল (মিনিট)', 'Length (minutes)'), `<input type="number" name="dur" min="15" max="480" step="5" required value="${esc(w.dur)}">`)}
      ${M.room ? `<input type="hidden" name="link" value="${esc(w.link || '')}"><p class="soft" style="grid-column:1/-1;margin:0" data-wb-roomnote>${T('ওয়েবিনারটি ছাত্র.com ক্লাসরুমে (এই সাইটের ভেতরে) হবে। আপনাকে কোনো লিংক দিতে হবে না; সময় হলে এখান থেকে “ওয়েবিনার শুরু করুন” চাপবেন।', 'The webinar runs in the ছাত্র.com classroom (inside this site). You do not need to give any link; when it is time, press “Open the webinar” here.')}</p>` : fld('link', T('Google Meet বা Zoom লিংক', 'Google Meet or Zoom link'), `<input name="link" type="url" maxlength="500" required value="${esc(w.link || '')}" placeholder="https://meet.google.com/abc-defg-hij">`, true)}
      <p class="err wide" data-wbmsg role="alert">${esc(M.msg)}</p>
      <div class="wide" style="display:flex;gap:.5rem;flex-wrap:wrap"><button type="submit" class="btn btn-p">${T('অনুমোদনের জন্য পাঠান', 'Send for approval')}</button><button type="button" class="btn btn-o" data-wbm-cancel>${T('থাক', 'Cancel')}</button></div>
      <p class="soft wide">${T('ছাত্র.com টিম অনুমোদন দিলে ওয়েবিনারটি ওয়েবসাইটে লাইভ হবে এবং আপনি ইমেইল পাবেন। লিংকটি প্রকাশ্যে দেখানো হয় না; যারা রেজিস্ট্রেশন করবেন তাঁরা শুরুর আগে ইমেইলে পাবেন।', 'Once the Chaatro.com team approves it, the webinar goes live on the website and you get an e-mail. The link is not shown publicly; registered people get it by e-mail before the start.')}</p>
    </form>`);
  };
  PX.webMentor = () => {
    const title = T('ওয়েবিনার', 'Webinars');
    if (!M.loaded && !M.err) { loadM(); return UI.card(title, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`); }
    if (M.err) return UI.card(title, `<p class="err">${esc(M.err)}</p>`);
    const intro = `<p class="soft">${T('ওয়েবিনার হলো সবার জন্য উন্মুক্ত ফ্রি লাইভ সেশন। আপনি নিজেই ওয়েবিনার তৈরি করতে পারেন; ছাত্র.com টিম অনুমোদন দিলে সেটি ওয়েবসাইটে লাইভ হবে।', 'A webinar is a free live session open to everyone. You can create one yourself; it goes live on the website once the Chaatro.com team approves it.')}</p>`;
    const top = M.edit ? mForm() : `<p><button type="button" class="btn btn-p" data-wbm-new>＋ ${T('নতুন ওয়েবিনার তৈরি করুন', 'Create a webinar')}</button></p>`;
    const rows = M.rows.length ? M.rows.map(w => { const pub = w.status === 'open' || w.status === 'closed', mine = w.status === 'pending' || w.status === 'rejected';
      return `<div class="wbp-row" data-wbm="${esc(w.id)}"><div>${w.thumb ? `<img class="wbp-thumb" src="${esc(w.thumb)}" alt="" loading="lazy">` : ''}<h4>${esc(w.title)}</h4><small>${esc(when(w))} · ${n(w.dur)} ${T('মিনিট', 'min')}</small>${pageLink(w)}
          ${w.status === 'pending' ? `<small>${T('ছাত্র.com টিম দেখছে। অনুমোদন হলে ইমেইল পাবেন।', 'The Chaatro.com team is reviewing it. You will get an e-mail when it is approved.')}</small>` : ''}${w.status === 'rejected' ? `<small class="err">${T('কারণ', 'Reason')}: ${esc(w.reason || '')}</small>` : ''}</div>
        <div>${chip(w)}${pub ? `<small><b>${n(w.regs)}</b> ${T('জন রেজিস্ট্রেশন করেছেন', 'registered')}</small>` : ''}</div>
        <div class="wbp-acts">${pub && !w.over && (w.join || w.link) ? `<a class="btn btn-p btn-sm" href="${esc(w.join || w.link)}" target="_blank" rel="noopener noreferrer" data-wb-open>${T('ওয়েবিনার শুরু করুন', 'Open the webinar')}</a>` : ''}
          ${mine && !w.over ? `<button type="button" class="btn btn-p btn-sm" data-wbm-edit="${esc(w.id)}">✎ ${w.status === 'rejected' ? T('ঠিক করে আবার পাঠান', 'Correct and send again') : T('এডিট', 'Edit')}</button>` : ''}
          ${pub ? `<button type="button" class="btn btn-o btn-sm" data-wbm-open="${esc(w.id)}" aria-expanded="${M.open === w.id}">${M.open === w.id ? T('তালিকা বন্ধ করুন', 'Hide list') : T('কারা রেজিস্ট্রেশন করেছে', 'Who registered')}</button>` : ''}</div>
        ${M.open === w.id ? `<div class="wbp-det">${w.names.length ? `<b>${n(w.names.length)} ${T('জন', 'people')}</b><ol class="wbp-names">${w.names.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : UI.empty(T('এখনো কেউ রেজিস্ট্রেশন করেনি।', 'Nobody has registered yet.'))}<p class="soft" style="margin:.6rem 0 0">${T('এখানে শুধু নাম দেখানো হয়। ফোন নম্বর ও ইমেইল ছাত্র.com-এর কাছে থাকে।', 'Only names are shown here. Phone numbers and e-mails stay with Chaatro.com.')}</p></div>` : ''}</div>`; }).join('')
      : UI.empty(T('আপনার এখনো কোনো ওয়েবিনার নেই। উপরের বাটন চেপে প্রথমটি তৈরি করুন।', 'You have no webinar yet. Press the button above to create your first one.'));
    return top + UI.card(title, intro + rows);
  };
  document.addEventListener('click', e => {
    let b = e.target.closest && e.target.closest('[data-wbm-open]'); if (b) { const id = b.getAttribute('data-wbm-open'); M.open = M.open === id ? '' : id; PX.refresh(); return; }
    b = e.target.closest && e.target.closest('[data-wbm-new]'); if (b) { M.edit = 'new'; M.msg = ''; PX.refresh(); return; }
    b = e.target.closest && e.target.closest('[data-wbm-edit]'); if (b) { M.edit = b.getAttribute('data-wbm-edit'); M.msg = ''; PX.refresh(); window.scrollTo(0, 0); return; }
    b = e.target.closest && e.target.closest('[data-wbm-cancel]'); if (b) { M.edit = ''; M.msg = ''; PX.refresh(); }
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest && e.target.closest('form[data-wbmf]'); if (!f) return;
    e.preventDefault();
    const v = f.elements, body = { op: 'websave', id: f.getAttribute('data-wbmf') || undefined, title: v.title.value.trim(), desc: v.desc.value.trim(), date: v.date.value, time: v.time.value, dur: v.dur.value, link: v.link.value.trim(), thumb: v.thumb.value || undefined };
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    const r = await call('/api/me', body);
    if (r.status === 200 && r.j && r.j.ok) { M.edit = ''; M.msg = ''; M.loaded = false; if (PX.toast) PX.toast(T('অনুমোদনের জন্য পাঠানো হয়েছে', 'Sent for approval')); loadM(); return; }
    btn.disabled = false; M.msg = errText(r.j && r.j.code); const m = f.querySelector('[data-wbmsg]'); if (m) m.textContent = M.msg;   /* what was typed stays in the form */
  });
  window.addEventListener('hashchange', () => { if (!hereA()) { D.loaded = false; D.err = ''; D.edit = ''; D.open = ''; D.regs = null; D.msg = ''; D.mailNote = {}; D.rej = ''; } if (!hereT()) { M.loaded = false; M.err = ''; M.open = ''; M.edit = ''; M.msg = ''; } });
})();
