/* Webinars: the list page (/webinars), each webinar's own page with its registration form (/webinar/<name>-<id>),
   the strip on the home page, and registering.
   A webinar card is made by an admin (admin panel → Webinars). Anyone can register without a login: name and e-mail must be
   filled, phone / WhatsApp and location may be left empty.
   The joining link is never in the public list: a registered person gets it by e-mail before the start, and from then on
   also sees it here. Server: server/webinar.js, api/public.js (?webinars=1), api/me.js (?webinars=1, op 'webreg'). */
(function () {
  'use strict';
  var A = window.CHAUTH;
  var LIST = null, PAST = [], MINE = {}, ME = { name: '', phone: '' }, OPEN = '', NOTE = {}, BUSY = '', MKEY = '', ONE = null, ONEKEY = '', DRAFT = {}, SHUT = '', GUEST = {};   /* SHUT: the webinar whose form the visitor closed with Cancel */   /* ONE: the webinar whose own page is open (it may be over, so it is not always in LIST) */
  function B() { return window.CH && CH.lang() === 'bn'; }
  function T(bn, en) { return B() ? bn : en; }
  function esc(s) { return window.CH ? CH.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(n) { return window.CH && CH.num ? CH.num(n) : String(n); }
  function who() { return A && A.user && !A.provisional ? A.user : null; }
  function root() { return document.getElementById('web-root'); }
  var ERR = {
    BAD_EMAIL: ['সঠিক ইমেইল ঠিকানা দিন।', 'Please enter a valid e-mail address.'],
    TOO_MANY: ['অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।', 'Too many tries. Please wait a while and try again.'],
    BUSY: ['এই মুহূর্তে অনেকে রেজিস্ট্রেশন করছেন। কয়েক মিনিট পরে আবার চেষ্টা করুন।', 'Many people are registering right now. Please try again in a few minutes.'],
    BAD_NAME: ['আপনার নাম লিখুন।', 'Please enter your name.'],
    BAD_PHONE: ['সঠিক মোবাইল নম্বর দিন (যেমন 01712345678)।', 'Please enter a valid mobile number (e.g. 01712345678).'],
    CLOSED: ['এই ওয়েবিনারের রেজিস্ট্রেশন বন্ধ হয়ে গেছে।', 'Registration for this webinar is closed.'],
    CANCELLED: ['এই ওয়েবিনারটি বাতিল হয়েছে।', 'This webinar has been cancelled.'],
    OVER: ['এই ওয়েবিনারটি শেষ হয়ে গেছে।', 'This webinar is over.'],
    STARTED: ['এই ওয়েবিনারের রেজিস্ট্রেশন আর নেওয়া হচ্ছে না।', 'Not accepting any responses.'],
    NOT_FOUND: ['ওয়েবিনারটি পাওয়া যায়নি।', 'That webinar was not found.'],
    BAD_ANSWER: ['প্রশ্নগুলোর উত্তর ঠিকভাবে দিন।', 'Please answer the questions correctly.'],
    VIEW_ONLY: ['“View as” মোডে রেজিস্ট্রেশন করা যায় না।', 'You cannot register in “View as” mode.'],
    LOGIN_REQUIRED: ['আগে লগইন করুন।', 'Please log in first.']
  };
  function errText(c) { var e = ERR[c]; return e ? T(e[0], e[1]) : T('কাজটি করা গেল না। একটু পরে আবার চেষ্টা করুন।', 'That did not work. Please try again in a moment.'); }
  function call(path, body) {
    return A.token().then(function (tk) {
      if (!tk) return { status: 401, j: { ok: false, code: 'LOGIN_REQUIRED' } };
      var h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
      return fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { status: r.status, j: j }; }); })
        .catch(function () { return { status: 0, j: null }; });
    });
  }
  /* the date and time of a card, always shown in Bangladesh time */
  function when(w) {
    var d = new Date(w.start), loc = B() ? 'bn-BD' : 'en-GB', o = { timeZone: 'Asia/Dhaka' };
    try { return { day: d.toLocaleDateString(loc, Object.assign({ day: 'numeric' }, o)), mon: d.toLocaleDateString(loc, Object.assign({ month: 'short' }, o)),
      full: d.toLocaleDateString(loc, Object.assign({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, o)), time: d.toLocaleTimeString(B() ? 'bn-BD' : 'en-US', Object.assign({ hour: 'numeric', minute: '2-digit', hour12: true }, o)) }; }
    catch (e) { return { day: w.date.slice(8), mon: w.date.slice(5, 7), full: w.date, time: w.time }; }
  }
  function loadList(force) {
    return fetch('/api/public?webinars=1', { cache: force ? 'no-store' : 'default' }).then(function (r) { return r.json(); }).then(function (j) {
      var had = LIST && LIST.length; LIST = j && j.ok && Array.isArray(j.webinars) ? j.webinars : (LIST || []); PAST = j && j.ok && Array.isArray(j.past) ? j.past : PAST;
      return !!LIST.length !== !!had;
    }).catch(function () { if (!LIST) LIST = []; return false; });
  }
  function loadMine() {
    var u = who(); if (!u) { MINE = {}; MKEY = ''; return Promise.resolve(); }
    return call('/api/me?webinars=1').then(function (r) { if (r.status === 200 && r.j && r.j.ok) { MINE = r.j.mine || {}; ME = { name: r.j.name || u.name || '', phone: r.j.phone || '' }; MKEY = u.id; } });
  }

  /* ---- the mentor's own questions (server/webquestions.js). Everyone sees them on the webinar's page and answers them
     with the registration form. ---- */
  function qs(w) { return w && Array.isArray(w.questions) ? w.questions : []; }
  function wordCount(v) { v = String(v || '').trim(); return v ? v.split(/\s+/).length : 0; }
  function qField(q, i, val) {
    var nm = 'q_' + q.id, req = q.required ? ' <i aria-hidden="true">*</i>' : '', lab = '<span>' + num(i + 1) + '. ' + esc(q.text) + req + '</span>', h = '';
    if (q.type === 'short') h = '<input name="' + nm + '" maxlength="200" value="' + esc(val || '') + '"><small>' + T('সর্বোচ্চ ২০ শব্দ', 'Up to 20 words') + '</small>';
    else if (q.type === 'long') h = '<textarea name="' + nm + '" maxlength="1000" rows="4">' + esc(val || '') + '</textarea><small>' + T('সর্বোচ্চ ১০০ শব্দ', 'Up to 100 words') + '</small>';
    else if (q.type === 'number') h = '<input name="' + nm + '" inputmode="decimal" maxlength="12" value="' + esc(val === undefined || val === null ? '' : val) + '"><small>' + T('শুধু সংখ্যা লিখুন', 'Numbers only') + '</small>';
    else if (q.type === 'scale5' || q.type === 'scale10') { var top = q.type === 'scale5' ? 5 : 10, o = '<option value="">' + T('বেছে নিন', 'Choose') + '</option>';
      for (var k = 1; k <= top; k++) o += '<option value="' + k + '"' + (Number(val) === k ? ' selected' : '') + '>' + num(k) + '</option>';
      h = '<select name="' + nm + '">' + o + '</select><small>' + T('১ = সবচেয়ে কম, ', '1 = lowest, ') + num(top) + T(' = সবচেয়ে বেশি', ' = highest') + '</small>'; }
    else if (q.type === 'choice') h = '<select name="' + nm + '"><option value="">' + T('বেছে নিন', 'Choose') + '</option>' + (q.options || []).map(function (x) { return '<option value="' + esc(x) + '"' + (val === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    else if (q.type === 'multi') { var got = Array.isArray(val) ? val : [];
      return '<fieldset class="af-f wb-q" data-wbq="' + esc(q.id) + '"><legend>' + lab + '</legend>' + (q.options || []).map(function (x) { return '<label class="wb-opt"><input type="checkbox" name="' + nm + '" value="' + esc(x) + '"' + (got.indexOf(x) >= 0 ? ' checked' : '') + '> ' + esc(x) + '</label>'; }).join('') + '<small>' + T('একাধিক বেছে নিতে পারেন', 'You can choose more than one') + '</small></fieldset>'; }
    else if (q.type === 'yesno') return '<fieldset class="af-f wb-q" data-wbq="' + esc(q.id) + '"><legend>' + lab + '</legend>' + [['yes', T('হ্যাঁ', 'Yes')], ['no', T('না', 'No')]].map(function (x) { return '<label class="wb-opt"><input type="radio" name="' + nm + '" value="' + x[0] + '"' + (val === x[0] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') + '</fieldset>';
    return '<label class="af-f wb-q" data-wbq="' + esc(q.id) + '">' + lab + h + '</label>';
  }
  function qBlock(w, vals) {
    var list = qs(w); if (!list.length) return '';
    return '<div class="wb-qs" data-wb-qs><h3>' + T('মেন্টরের প্রশ্ন', 'Questions from the mentor') + '</h3>'
      + list.map(function (q, i) { return qField(q, i, (vals || {})[q.id]); }).join('') + '</div>';
  }
  /* what the form holds for the questions -> { answers } or { bad: 'the message' } */
  function qCollect(f, w) {
    var out = {}, bad = '';
    qs(w).forEach(function (q, i) {
      if (bad) return;
      var nm = 'q_' + q.id, v, pre = T('প্রশ্ন ' + num(i + 1) + ': ', 'Question ' + (i + 1) + ': ');
      if (q.type === 'multi') v = Array.prototype.slice.call(f.querySelectorAll('input[name="' + nm + '"]:checked')).map(function (x) { return x.value; });
      else if (q.type === 'yesno') { var c = f.querySelector('input[name="' + nm + '"]:checked'); v = c ? c.value : ''; }
      else v = (f.elements[nm] ? f.elements[nm].value : '').trim();
      var empty = Array.isArray(v) ? !v.length : !v;
      if (empty) { if (q.required) bad = pre + T('উত্তর দিন।', 'please answer.'); return; }
      if (q.type === 'short' && wordCount(v) > 20) { bad = pre + T('সর্বোচ্চ ২০ শব্দে লিখুন।', 'use 20 words at most.'); return; }
      if (q.type === 'long' && wordCount(v) > 100) { bad = pre + T('সর্বোচ্চ ১০০ শব্দে লিখুন।', 'use 100 words at most.'); return; }
      out[q.id] = v;
    });
    return bad ? { bad: bad, answers: out } : { answers: out };
  }
  /* the server refused an answer: say which question and why */
  function qErr(j, w) {
    var list = qs(w), at = -1; list.forEach(function (q, i) { if (j && q.id === j.q) at = i; });
    var pre = at >= 0 ? T('প্রশ্ন ' + num(at + 1) + ': ', 'Question ' + (at + 1) + ': ') : '', y = j && j.why;
    return pre + (y === 'required' ? T('উত্তর দিন।', 'please answer.') : y === 'words' ? T('উত্তরটি বেশি লম্বা হয়েছে; ছোট করুন।', 'the answer is too long; please shorten it.') : y === 'number' ? T('শুধু একটি সংখ্যা লিখুন (সর্বোচ্চ ৭ অঙ্ক)।', 'write one number only (7 digits at most).')
      : y === 'contact' ? T('উত্তরে ফোন নম্বর বা ইমেইল লিখবেন না।', 'do not write a phone number or an e-mail address in the answer.') : T('তালিকা থেকে উত্তর বেছে নিন।', 'please choose an answer from the list.'));
  }

  /* registration closes by itself when the webinar starts; the webinar stays on the website */
  function shut(w) { return !!w.over || w.accepting === false && w.status === 'open' || Date.now() >= new Date(w.start).getTime(); }
  function noMore() { return T('আর কোনো রেজিস্ট্রেশন নেওয়া হচ্ছে না', 'Not accepting any responses'); }
  /* ONE form for everybody: name and e-mail must be filled, phone / WhatsApp and location may be left empty, then the mentor's
     own questions. No login is asked for; a person who is already logged in finds the name and address filled in. */
  function form(w) {
    var u = who(), guest = !u, m = MINE[w.id] || {}, nm = m.name || ME.name || (u && u.name) || '', ph = m.phone || ME.phone || '', em = m.email || (u && u.email) || '';
    var opt = ' <small class="wb-optional">' + T('(ঐচ্ছিক)', '(optional)') + '</small>';
    return '<form class="wb-form" data-wb-form="' + esc(w.id) + '"' + (guest ? ' data-wb-guest' : '') + ' novalidate>'
      + '<label class="af-f"><span>' + T('আপনার নাম', 'Your name') + ' <i aria-hidden="true">*</i></span><input name="name" required maxlength="80" autocomplete="name" value="' + esc(nm) + '"></label>'
      + '<label class="af-f"><span>' + T('ইমেইল ঠিকানা', 'E-mail address') + ' <i aria-hidden="true">*</i></span><input name="email" type="email" required maxlength="200" autocomplete="email" inputmode="email" value="' + esc(em) + '"><small>' + T('যোগ দেওয়ার লিংক এই ঠিকানায় যাবে।', 'The joining link is sent to this address.') + '</small></label>'
      + (guest ? '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="wb-hp">' : '')
      + '<label class="af-f"><span>' + T('ফোন / WhatsApp নম্বর', 'Phone / WhatsApp number') + opt + '</span><input name="phone" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="01XXXXXXXXX" value="' + esc(ph) + '"></label>'
      + '<label class="af-f"><span>' + T('লোকেশন', 'Location') + opt + '</span><input name="district" maxlength="80" autocomplete="address-level2" placeholder="' + T('যেমন: মিরপুর, ঢাকা', 'e.g. Mirpur, Dhaka') + '" value="' + esc(m.district || '') + '"></label>'
      + qBlock(w, DRAFT[w.id] || m.answers)
      + '<p class="err" data-wb-err role="alert">' + esc(NOTE[w.id] || '') + '</p>'
      + '<div class="wb-acts"><button type="submit" class="btn btn-p"' + (BUSY === w.id ? ' disabled' : '') + '>' + (BUSY === w.id ? T('সেভ হচ্ছে…', 'Saving…') : MINE[w.id] ? T('সেভ করুন', 'Save') : T('রেজিস্ট্রেশন সম্পন্ন করুন', 'Complete registration')) + '</button>'
      + (guest ? '' : '<button type="button" class="btn btn-o" data-wb-close>' + T('থাক', 'Cancel') + '</button>') + '</div>'
      + '<p class="af-note">' + (qs(w).length ? T('আপনার ইমেইল, ফোন নম্বর ও লোকেশন শুধু ছাত্র.com দেখে। ওয়েবিনারের মেন্টর আপনার নাম আর উপরের প্রশ্নগুলোর উত্তর দেখেন।', 'Only Chaatro.com sees your e-mail, phone number and location. The webinar\'s mentor sees your name and your answers to the questions above.') : T('আপনার ইমেইল, ফোন নম্বর ও লোকেশন শুধু ছাত্র.com দেখে। ওয়েবিনারের মেন্টর শুধু আপনার নাম দেখেন।', 'Only Chaatro.com sees your e-mail, phone number and location. The webinar\'s mentor sees your name only.')) + '</p></form>';
  }
  function action(w) {
    var u = who(), m = MINE[w.id];
    if (!u && GUEST[w.id]) return '<div class="wb-done" data-wb-guest-done><p class="wb-ok">✓ ' + T('রেজিস্ট্রেশন হয়ে গেছে', 'You are registered') + '</p><p class="mute">' + T('যোগ দেওয়ার লিংক শুরুর আগে আপনার ইমেইলে (' + esc(GUEST[w.id]) + ') যাবে। স্প্যাম ফোল্ডারও দেখবেন।', 'The joining link will be e-mailed to you (' + esc(GUEST[w.id]) + ') before the start. Please check your spam folder too.') + '</p></div>';
    if (!m && shut(w)) return '<p class="wb-shut" data-wb-shut>' + noMore() + '</p><p class="mute">' + T('ওয়েবিনারটি শুরু হয়ে গেছে, তাই নতুন রেজিস্ট্রেশন বন্ধ।', 'The webinar has started, so registration is closed.') + '</p>';
    if (OPEN === w.id && u) return form(w);
    /* a webinar with questions: a logged-in visitor sees them at once, in the form itself */
    if (u && !m && w.status === 'open' && qs(w).length && SHUT !== w.id) return form(w);
    if (m) {
      return '<div class="wb-done"><p class="wb-ok">✓ ' + T('আপনি রেজিস্ট্রেশন করেছেন', 'You are registered') + '</p>'
        + (m.link ? '<a class="btn btn-p btn-lg" href="' + esc(m.link) + '" target="_blank" rel="noopener noreferrer" data-wb-join>' + T('ওয়েবিনারে যোগ দিন', 'Join the webinar') + '</a>'
          : '<p class="mute">' + T('শুরুর আগে যোগ দেওয়ার লিংক আপনার ইমেইলে (' + esc(m.email || (u ? u.email : '')) + ') পাঠানো হবে, আর এখানেও দেখাবে।', 'Before it starts, the joining link will be e-mailed to you (' + esc(m.email || (u ? u.email : '')) + ') and will also show here.') + '</p>')
        + '<p><button type="button" class="btn btn-o btn-sm" data-wb-open="' + esc(w.id) + '">' + T('আমার তথ্য ঠিক করুন', 'Correct my details') + '</button></p></div>';
    }
    if (w.status !== 'open') return '<p class="mute">' + errText('CLOSED') + '</p>';
    if (!u) return form(w);
    return '<button type="button" class="btn btn-p btn-lg" data-wb-open="' + esc(w.id) + '">' + T('ফ্রি রেজিস্ট্রেশন করুন', 'Register for free') + '</button>';
  }
  function card(w, small) {
    var t = when(w);
    var href = esc(w.path || '#webinars');
    var pic = '<a class="wb-thumb" href="' + href + '" tabindex="-1" aria-hidden="true">' + (w.thumb ? '<img src="' + esc(w.thumb) + '" alt="" loading="lazy" width="640" height="360">' : '<span class="wb-nothumb"></span>')
      + '<span class="wb-date"><b>' + esc(t.day) + '</b><span>' + esc(t.mon) + '</span></span></a>';
    return '<article class="wb-card' + (small ? ' wb-sm' : '') + '" data-wb="' + esc(w.id) + '">' + pic
      + '<div class="wb-body">' + (w.over ? '<span class="wb-free wb-old">' + T('শেষ হয়েছে', 'Finished') + '</span>' : w.state === 'live' ? '<span class="wb-live">' + T('এখন চলছে', 'Live now') + '</span>' : '<span class="wb-free">' + T('ফ্রি ওয়েবিনার', 'Free webinar') + '</span>')
      + '<h3><a href="' + href + '">' + esc(w.title) + '</a></h3>'
      + '<p class="wb-meta">' + esc(t.full) + ' · <b>' + esc(t.time) + '</b> ' + T('(বাংলাদেশ সময়)', '(Bangladesh time)') + ' · ' + num(w.dur) + ' ' + T('মিনিট', 'min') + '</p>'
      + (w.mentorName ? '<p class="wb-host">' + T('মেন্টর: ', 'Mentor: ') + '<b>' + esc(w.mentorName) + '</b></p>' : '')
      + (w.desc ? '<p class="wb-desc wb-clip">' + esc(w.desc) + '</p>' : '')
      + '<p class="wb-n">' + (w.regs > 0 ? num(w.regs) + ' ' + T('জন রেজিস্ট্রেশন করেছেন', w.regs === 1 ? 'person registered' : 'people registered') : T('প্রথম রেজিস্ট্রেশনটি আপনার হোক', 'Be the first to register')) + '</p>'
      + (shut(w) && !MINE[w.id] ? '<p class="wb-shut" data-wb-shut>' + noMore() + '</p>' : '')
      + '<a class="btn ' + (shut(w) && !MINE[w.id] ? 'btn-o' : 'btn-p') + ' btn-sm" href="' + href + '">' + (shut(w) && !(MINE[w.id] && MINE[w.id].link) ? T('বিস্তারিত দেখুন', 'View details') : MINE[w.id] ? (MINE[w.id].link ? T('যোগ দিন', 'Join') : T('✓ রেজিস্ট্রেশন হয়েছে · বিস্তারিত', '✓ Registered · details')) : T('ফ্রি রেজিস্ট্রেশন করুন', 'Register for free')) + '</a>'
      + '</div></article>';
  }
  /* which webinar does this page belong to? ('' = the list). The address ends with the webinar's ten-character id. */
  function oneKey() { var r = root(), v = r ? r.getAttribute('data-one') || '' : ''; var m = /(?:^|-)([0-9a-f]{10})$/.exec(v); return m ? 'wb_' + m[1] : (v ? 'bad' : ''); }
  function setHead(title, desc) {
    try { if (title) document.title = title + ' | ' + (B() ? 'ছাত্র.com' : 'ছাত্র.com'); var md = document.querySelector('meta[name="description"]'); if (md && desc) md.content = desc; } catch (e) { /* ignore */ }
  }
  /* share buttons are icons; the Facebook and WhatsApp marks are the ones the footer uses */
  var SH_ICO = {
    copy: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    done: '<path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/>',
    facebook: '<path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/>',
    whatsapp: '<path d="M12 3.2a8.7 8.7 0 00-7.5 13.1L3.2 20.8l4.6-1.2A8.7 8.7 0 1012 3.2zm0 1.6a7.1 7.1 0 11-3.7 13.2l-.3-.2-2.1.6.6-2-.2-.3A7.1 7.1 0 0112 4.8zM9 8.4c-.2 0-.5.1-.7.4-.3.3-.9 1-.9 2.2s.9 2.5 1 2.6c.1.2 1.8 2.8 4.4 3.8 2.2.8 2.6.6 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3l-1.5-.7c-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1-.8-.4-1.6-.9-2.3-1.6-.6-.6-1-1.2-1.2-1.5-.1-.2 0-.3.1-.4l.4-.5c.1-.1.2-.3.2-.4.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4z"/>'
  };
  function shIco(k) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">' + SH_ICO[k] + '</svg>'; }
  function shName(label) { return ' aria-label="' + label + '" title="' + label + '"'; }
  function share(w) {
    var url = location.origin + (B() ? '/bn' : '') + w.path, text = w.title;
    return '<div class="wb-share"><small>' + T('শেয়ার করুন', 'Share') + '</small>'
      + '<button type="button" class="wb-sh" data-wb-copy="' + esc(url) + '"' + shName(T('লিংক কপি', 'Copy link')) + '>' + shIco('copy') + '</button>'
      + '<a class="wb-sh" target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url) + '"' + shName('Facebook') + '>' + shIco('facebook') + '</a>'
      + '<a class="wb-sh" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' + encodeURIComponent(text + ' ' + url) + '"' + shName('WhatsApp') + '>' + shIco('whatsapp') + '</a></div>';
  }
  /* the host on the webinar's own page: a square picture (or the first letter), the name and both institutions */
  function hostBlock(w) {
    if (!w.mentorName) return '';
    return '<div class="wb-who"><span class="wb-face" aria-hidden="true">' + esc(w.mentorName.trim().charAt(0))
      + (w.mentorPhoto ? '<img src="' + esc(w.mentorPhoto) + '" alt="" onerror="this.remove()">' : '') + '</span>'
      + '<div><p class="wb-host">' + T('মেন্টর: ', 'Mentor: ') + '<b>' + esc(w.mentorName) + '</b></p>'
      + (w.mentorInsts || []).map(function (x) { return '<small class="wb-inst">' + esc(x) + '</small>'; }).join('') + '</div></div>';
  }
  /* one webinar's own page: the thumbnail, the details, the registration form, sharing */
  function drawOne() {
    var r = root(); if (!r) return;
    var back = '<p class="wb-back"><a href="/webinars">← ' + T('সব ওয়েবিনার', 'All webinars') + '</a></p>';
    if (ONE === null) { r.innerHTML = '<div class="af-page wb-page">' + back + '<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p></div>'; return; }
    if (!ONE) { r.innerHTML = '<div class="af-page wb-page">' + back + '<div class="af-card"><h1>' + T('ওয়েবিনারটি পাওয়া যায়নি', 'This webinar was not found') + '</h1><p>' + T('লিংকটি ভুল হতে পারে, অথবা ওয়েবিনারটি সরিয়ে নেওয়া হয়েছে।', 'The link may be wrong, or the webinar has been removed.') + '</p><p><a class="btn btn-p" href="/webinars">' + T('সব ওয়েবিনার দেখুন', 'See all webinars') + '</a></p></div></div>'; return; }
    var w = ONE, t = when(w), gone = w.status === 'cancelled' ? errText('CANCELLED') : w.over ? errText('OVER') : '';
    setHead(w.title + T(' – ফ্রি ওয়েবিনার', ' – Free webinar'), (w.desc ? w.desc.replace(/\s+/g, ' ').slice(0, 120) + ' ' : '') + T('ফ্রি লাইভ ওয়েবিনার', 'Free live webinar') + (w.mentorName ? T(', মেন্টর ', ' with ') + w.mentorName : '') + '.');
    r.innerHTML = '<div class="af-page wb-page wb-one" data-wb="' + esc(w.id) + '">' + back
      + (w.thumb ? '<img class="wb-hero" src="' + esc(w.thumb) + '" alt="' + esc(w.title) + '" width="960" height="540">' : '')
      + (w.state === 'live' && !gone ? '<span class="wb-live">' + T('এখন চলছে', 'Live now') + '</span>' : '<span class="wb-free">' + T('ফ্রি ওয়েবিনার', 'Free webinar') + '</span>')
      + '<h1>' + esc(w.title) + '</h1>'
      + '<p class="wb-meta">' + esc(t.full) + ' · <b>' + esc(t.time) + '</b> ' + T('(বাংলাদেশ সময়)', '(Bangladesh time)') + ' · ' + num(w.dur) + ' ' + T('মিনিট', 'min') + '</p>'
      + hostBlock(w)
      + '<p class="wb-n">' + (w.regs > 0 ? num(w.regs) + ' ' + T('জন রেজিস্ট্রেশন করেছেন', w.regs === 1 ? 'person registered' : 'people registered') : T('প্রথম রেজিস্ট্রেশনটি আপনার হোক', 'Be the first to register')) + '</p>'
      + (w.desc ? '<div class="wb-about"><h2>' + T('এই ওয়েবিনারে যা থাকছে', 'About this webinar') + '</h2><p class="wb-desc">' + esc(w.desc).replace(/\n/g, '<br>') + '</p></div>' : '')
      + (w.video && window.CH && CH.player ? '<div class="wb-video">' + CH.player('https://youtu.be/' + w.video, '', '') + '</div>' : '')
      + '<div class="wb-act" data-wb-act>' + (gone ? '<p class="wb-gone">' + esc(gone) + '</p>' + (w.status === 'cancelled' ? '' : '<p class="wb-shut" data-wb-shut>' + noMore() + '</p>') + '<p><a class="btn btn-p" href="/webinars">' + T('অন্য ওয়েবিনার দেখুন', 'See other webinars') + '</a></p>' : action(w)) + '</div>'
      + share(w) + '</div>';
  }
  /* a redraw (the list arriving, the login settling) must not wipe what a visitor has already typed */
  function typed() {
    var f = document.querySelector('form[data-wb-guest]'); if (!f) return null;
    return { id: f.getAttribute('data-wb-form'), v: Array.prototype.map.call(f.elements, function (x) { return x.name ? [x.name, x.value, x.type === 'checkbox' || x.type === 'radio' ? x.checked : null] : null; }).filter(Boolean), at: document.activeElement && f.contains(document.activeElement) ? document.activeElement.name : '' };
  }
  function retype(k) {
    var f = k && document.querySelector('form[data-wb-guest][data-wb-form="' + k.id + '"]'); if (!f) return;
    k.v.forEach(function (p) {
      Array.prototype.forEach.call(f.querySelectorAll('[name="' + p[0] + '"]'), function (x) { if (p[2] === null) x.value = p[1]; else if (x.value === p[1]) x.checked = p[2]; });
    });
    if (k.at) { var x = f.querySelector('[name="' + k.at + '"]'); if (x) x.focus(); }
  }
  function draw() { var k = typed(); paint(); retype(k); }
  function paint() {
    var r = root(); if (!r) return;
    if (oneKey()) { drawOne(); return; }
    var head = '<h1>' + T('ফ্রি ওয়েবিনার', 'Free webinars') + '</h1><p class="af-lead">' + T('আমাদের মেন্টরদের সাথে লাইভ সেশন। পছন্দের ওয়েবিনারে ঢুকে নাম আর ইমেইল ঠিকানা লিখলেই রেজিস্ট্রেশন হয়ে যাবে। শুরুর আগে যোগ দেওয়ার লিংক ইমেইলে পাবেন।', 'Live sessions with our mentors. Open a webinar, enter your name and e-mail address, and you are registered. The joining link is e-mailed to you before the start.') + '</p>';
    setHead(T('ফ্রি ওয়েবিনার – মেন্টরদের লাইভ সেশন', 'Free webinars: live sessions with mentors'), T('ছাত্র.com-এর মেন্টরদের সাথে ফ্রি লাইভ ওয়েবিনার। ফ্রি রেজিস্ট্রেশন করুন।', 'Free live webinars with Chaatro.com mentors. Register free and get the joining link by e-mail before the start.'));
    if (LIST === null) { r.innerHTML = '<div class="wb-page wb-all">' + head + '<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p></div>'; return; }
    var old = PAST.length ? '<h2 class="wb-pasth">' + T('আগের ওয়েবিনার', 'Past webinars') + '</h2><p class="mute">' + T('এগুলো শেষ হয়ে গেছে; আর রেজিস্ট্রেশন নেওয়া হচ্ছে না।', 'These are finished and are not accepting any responses.') + '</p><div class="wbn-grid wb-past" data-wb-past>' + PAST.map(function (w) { return card(w); }).join('') + '</div>' : '';
    r.innerHTML = '<div class="wb-page wb-all">' + head + (LIST.length ? '<div class="wbn-grid">' + LIST.map(function (w) { return card(w); }).join('') + '</div>' + old
      : PAST.length ? '<div class="af-card"><h2>' + T('এই মুহূর্তে নতুন কোনো ওয়েবিনার নেই', 'No new webinar is scheduled right now') + '</h2><p>' + T('নতুন ওয়েবিনার এলে এখানে দেখাবে।', 'New webinars will show here.') + '</p></div>' + old
      : '<div class="af-card"><h2>' + T('এই মুহূর্তে কোনো ওয়েবিনার নেই', 'No webinar is scheduled right now') + '</h2><p>' + T('নতুন ওয়েবিনার এলে এখানে দেখাবে। কিছুদিন পর আবার দেখুন।', 'New webinars will show here. Please check back soon.') + '</p><p><a class="btn btn-o" href="/courses">' + T('কোর্স দেখুন', 'Browse courses') + '</a></p></div>') + '</div>';
  }
  function loadOne(key) {
    if (key === 'bad') { ONE = false; ONEKEY = key; return Promise.resolve(); }
    var hit = (LIST || []).filter(function (w) { return w.id === key; })[0];
    if (ONEKEY !== key) { ONE = hit || null; ONEKEY = key; }
    return fetch('/api/public?webinars=1&one=' + encodeURIComponent(key.replace(/^wb_/, '')), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (j) { if (ONEKEY !== key) return; ONE = j && j.ok && j.webinar ? j.webinar : (j && j.ok ? false : (ONE || false)); })
      .catch(function () { if (ONEKEY === key && ONE === null) ONE = hit || false; });
  }
  function mount() {
    if (!root()) return;
    var key = oneKey();
    if (key && ONEKEY !== key) { ONE = null; }
    draw();
    Promise.all([key ? loadOne(key) : loadList(true), loadMine()]).then(function () {
      if (!root() || oneKey() !== key) return;
      draw();
    });
  }
  /* the home page: ONE card that holds every coming webinar in a row that slides left and right (swipe, or the two arrows),
     with "View all webinars" to the full list; nothing at all when there is no webinar */
  function homeSection() {
    if (!LIST || !LIST.length) return '';
    var many = LIST.length > 1, arrow = function (d, l) { return '<button type="button" class="wb-arrow" data-wb-slide="' + d + '" aria-label="' + l + '">' + (d < 0 ? '‹' : '›') + '</button>'; };
    return '<section class="sec wb-home"><div class="wrap"><div class="wb-box"><div class="sec-h"><div><h2>' + T('ফ্রি ওয়েবিনার', 'Free webinars') + '</h2><p>' + T('মেন্টরদের সাথে লাইভ সেশন, সবার জন্য উন্মুক্ত।', 'Live sessions with our mentors, open to everyone.') + '</p></div>'
      + '<div class="wb-tools">' + (many ? arrow(-1, T('আগের ওয়েবিনার', 'Previous webinars')) + arrow(1, T('পরের ওয়েবিনার', 'Next webinars')) : '') + '<a class="btn btn-p" href="/webinars" data-wb-all>' + T('সব ওয়েবিনার দেখুন', 'View all webinars') + '</a></div></div>'
      + '<div class="wb-slider" data-wb-slider tabindex="0" role="region" aria-label="' + T('আসন্ন ওয়েবিনার', 'Coming webinars') + '">' + LIST.map(function (w) { return card(w, true); }).join('') + '</div></div></div></section>';
  }

  /* the form stays on the page while it is sent, so what was typed is still there if the save fails */
  function sendGuest(f, id, data, card) {
    var btn = f.querySelector('button[type=submit]'), box = f.querySelector('[data-wb-err]'), label = btn.textContent;
    BUSY = id; NOTE = {}; box.textContent = ''; btn.disabled = true; btn.textContent = T('সেভ হচ্ছে…', 'Saving…');
    fetch('/api/forms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'webreg', data: data }), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return null; }); }).catch(function () { return null; }).then(function (j) {
        BUSY = '';
        if (j && j.ok) {
          GUEST[id] = data.email; delete DRAFT[id];
          (LIST || []).forEach(function (w) { if (w.id === id) w.regs = (w.regs || 0) + 1; }); if (ONE && ONE.id === id && !(LIST || []).some(function (w) { return w === ONE; })) ONE.regs = (ONE.regs || 0) + 1;
          draw(); return;
        }
        var code = j && (j.code || j.error), msg = code === 'BAD_ANSWER' ? qErr(j, card) : errText(code);
        var now = document.querySelector('form[data-wb-guest][data-wb-form="' + id + '"]'); if (!now) return;
        now.querySelector('[data-wb-err]').textContent = msg; var b = now.querySelector('button[type=submit]'); b.disabled = false; b.textContent = label;
      });
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-wb-open]');
    if (c) { OPEN = c.getAttribute('data-wb-open'); SHUT = ''; NOTE = {}; draw(); var f = document.querySelector('form[data-wb-form] input[name=phone]'); if (f && !f.value) f.focus(); return; }
    c = e.target.closest && e.target.closest('[data-wb-slide]');
    if (c) { var sl = document.querySelector('[data-wb-slider]'), one = sl && sl.querySelector('.wb-card'); if (sl && one) sl.scrollBy({ left: Number(c.getAttribute('data-wb-slide')) * (one.getBoundingClientRect().width + 18), behavior: 'smooth' }); return; }
    c = e.target.closest && e.target.closest('[data-wb-copy]');
    if (c) { var url = c.getAttribute('data-wb-copy'), mark = function (k, l) { c.innerHTML = shIco(k); c.setAttribute('aria-label', l); c.title = l; }, done = function () { mark('done', T('কপি হয়েছে', 'Copied')); setTimeout(function () { mark('copy', T('লিংক কপি', 'Copy link')); }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done); else done(); return; }
    c = e.target.closest && e.target.closest('[data-wb-close]');
    if (c) { var cf = c.closest('form[data-wb-form]'); SHUT = cf ? cf.getAttribute('data-wb-form') : ''; OPEN = ''; NOTE = {}; DRAFT = {}; draw(); }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-wb-form]'); if (!f) return;
    e.preventDefault(); if (BUSY) return;
    var id = f.getAttribute('data-wb-form'), v = f.elements, name = v.name.value.trim(), phone = v.phone.value.replace(/[\s-]/g, ''), district = v.district.value.trim();
    var guest = f.hasAttribute('data-wb-guest'), email = v.email.value.trim();
    var bad = name.length < 2 ? 'BAD_NAME' : !/^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[a-z]{2,}$/i.test(email) ? 'BAD_EMAIL' : phone && !/^(?:\+?88)?01[3-9]\d{8}$/.test(phone) && !/^\+(?!880)[1-9]\d{7,14}$/.test(phone) ? 'BAD_PHONE' : '';
    if (bad) { NOTE[id] = errText(bad); f.querySelector('[data-wb-err]').textContent = NOTE[id]; return; }
    var card = (ONE && ONE.id === id ? ONE : null) || (LIST || []).filter(function (w) { return w.id === id; })[0] || null, qa = qCollect(f, card);
    if (qa.bad) { NOTE[id] = qa.bad; f.querySelector('[data-wb-err]').textContent = NOTE[id]; return; }
    DRAFT[id] = qa.answers;   /* what was answered stays in the form if the save fails */
    if (guest) { sendGuest(f, id, { wid: id, name: name, email: email, phone: phone, district: district, answers: qa.answers, website: v.website.value }, card); return; }
    /* keep what was typed if the save fails */
    MINE[id] = MINE[id] || null; ME = { name: name, phone: phone }; var keep = { name: name, email: email, phone: phone, district: district };
    BUSY = id; NOTE = {}; f.querySelector('button[type=submit]').disabled = true;
    call('/api/me', { op: 'webreg', wid: id, name: name, email: email, phone: phone, district: district, answers: qa.answers }).then(function (r) {
      BUSY = '';
      if (r.status === 200 && r.j && r.j.ok) {
        var fresh = !MINE[id]; MINE[id] = r.j.reg; OPEN = ''; delete DRAFT[id];
        if (fresh) { (LIST || []).forEach(function (w) { if (w.id === id) w.regs = (w.regs || 0) + 1; }); if (ONE && ONE.id === id && !(LIST || []).some(function (w) { return w === ONE; })) ONE.regs = (ONE.regs || 0) + 1; }
        draw(); if (window.CH && CH.toast) CH.toast(fresh ? T('রেজিস্ট্রেশন হয়েছে। ইমেইল দেখুন।', 'You are registered. Check your e-mail.') : T('সেভ হয়েছে', 'Saved'));
        return;
      }
      if (!MINE[id]) delete MINE[id];
      NOTE[id] = r.j && r.j.code === 'BAD_ANSWER' ? qErr(r.j, card) : errText(r.j && r.j.code); draw();
      var g = document.querySelector('form[data-wb-form="' + id + '"]'); if (g) { g.elements.name.value = keep.name; g.elements.email.value = keep.email; g.elements.phone.value = keep.phone; g.elements.district.value = keep.district; }
    });
  });
  window.addEventListener('chauth', function () { var u = who(); if ((u ? u.id : '') !== MKEY) { if (!u) { MINE = {}; MKEY = ''; OPEN = ''; } if (root()) mount(); else loadMine(); } });

  window.CHWEB = { mount: mount, any: function () { return !!(LIST && LIST.length); }, homeSection: homeSection, list: function () { return LIST || []; } };
  /* the first load: when there is a coming webinar the menu link and the home strip appear */
  loadList(false).then(function (changed) {
    if (!changed || root()) return;
    var el = document.activeElement, typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
    if (!typing && window.CH && CH.rerender && !/^#(portal|a-|t-|s-)/.test(location.hash)) CH.rerender();
  });
})();
