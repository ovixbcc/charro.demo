/* Affiliate partners: the application page (#become-affiliate) and the partner's own page (#affiliate).
   The link to the application page is not in the menu; it sits small at the very bottom of the footer.
   Server: api/forms.js (type 'affiliate'), api/me.js (?aff=1), server/affiliate.js.
   The NID number and pictures go to the admin only: this page never gets them back. */
(function () {
  'use strict';
  var A = window.CHAUTH;
  function B() { return window.CH && CH.lang() === 'bn'; }
  function T(bn, en) { return B() ? bn : en; }
  function esc(s) { return window.CH ? CH.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function who() { return A && A.user && !A.provisional ? A.user : null; }
  function root() { return document.getElementById('aff-root'); }
  function put(html) { var r = root(); if (r) r.innerHTML = '<div class="af-page">' + html + '</div>'; }
  var MAXB = 5 * 1048576;

  var ERR = {
    INVALID: ['সব ঘর ঠিকভাবে পূরণ করুন (নাম, মোবাইল নম্বর, এলাকা, পেমেন্ট নম্বর)।', 'Please fill in every field correctly (name, mobile number, area, payment number).'],
    BAD_NID: ['এনআইডি নম্বর ১০, ১৩ বা ১৭ সংখ্যার হতে হবে।', 'The NID number must have 10, 13 or 17 digits.'],
    FILES_REQUIRED: ['এনআইডির সামনের ও পেছনের ছবি দুটোই দিন।', 'Please add both the front and the back picture of your NID.'],
    PHOTO_REQUIRED: ['আপনার Google অ্যাকাউন্টে ছবি নেই। নিজের একটি ছবি দিন।', 'Your Google account has no picture. Please add a photo of yourself.'],
    BAD_FILE: ['ছবি JPG বা PNG হতে হবে এবং ৫ এমবির কম।', 'Pictures must be JPG or PNG and smaller than 5 MB.'],
    MUST_AGREE: ['শর্তে সম্মতি দিন।', 'Please accept the terms.'],
    ALREADY_APPLIED: ['আপনার একটি আবেদন আগে থেকেই জমা আছে।', 'You already have an application with us.'],
    ALREADY_AFFILIATE: ['আপনি ইতিমধ্যে একজন অ্যাফিলিয়েট পার্টনার।', 'You are already an affiliate partner.'],
    ROLE_CANNOT_APPLY: ['এই অ্যাকাউন্ট দিয়ে অ্যাফিলিয়েট হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'This account cannot become an affiliate. Please use a separate Google account.'],
    MENTOR_CANNOT_APPLY: ['মেন্টর অ্যাকাউন্ট দিয়ে অ্যাফিলিয়েট হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'A mentor account cannot become an affiliate. Please use a separate Google account.'],
    STUDENT_CANNOT_APPLY: ['যে অ্যাকাউন্ট দিয়ে কোর্স কেনা হয়েছে সেটি দিয়ে অ্যাফিলিয়েট হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'An account that has bought a course cannot become an affiliate. Please use a separate Google account.'],
    TOO_MANY: ['অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।', 'Too many tries. Please try again later.'],
    LOGIN_REQUIRED: ['আগে লগইন করুন।', 'Please log in first.']
  };
  function errText(code) { var e = ERR[code]; return e ? T(e[0], e[1]) : T('এখন করা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'That did not work. Please check your connection and try again.'); }

  function call(path, body) {
    return A.token().then(function (tk) {
      if (!tk) return { status: 401, j: { ok: false, code: 'AUTH_REQUIRED' } };
      var h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
      return fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { status: r.status, j: j }; }); })
        .catch(function () { return { status: 0, j: null }; });
    });
  }

  var intro = function () {
    return '<h1>' + T('ছাত্র.com অ্যাফিলিয়েট পার্টনার হোন', 'Become a Chaatro.com affiliate partner') + '</h1>'
      + '<p class="af-lead">' + T('আপনার এলাকার শিক্ষার্থীদের ছাত্র.com-এ নিয়ে আসুন। আপনার নিজস্ব লিংক বা কিউআর কোড দিয়ে আসা শিক্ষার্থী কোর্সে ভর্তি হলে আপনি কমিশন পাবেন।',
        'Bring the students around you to Chaatro.com. When a student who came through your own link or QR code enrols in a course, you earn a commission.') + '</p>';
  };
  function needLogin() {
    put(intro() + '<div class="af-card"><p>' + T('আবেদন করতে একটি Google অ্যাকাউন্ট দিয়ে লগইন করুন। মেন্টর বা স্টুডেন্ট অ্যাকাউন্ট নয়, আলাদা একটি অ্যাকাউন্ট ব্যবহার করুন।',
      'Log in with a Google account to apply. Use a separate account, not a mentor or student account.') + '</p><button type="button" class="btn btn-p btn-lg" data-google>' + T('Google দিয়ে লগইন করুন', 'Log in with Google') + '</button></div>');
  }
  function waiting(a, miss) {
    put(intro() + '<div class="af-card af-ok"><h2>' + T('আবেদন জমা হয়েছে', 'Application received') + '</h2><p>' + T('আপনার আবেদন যাচাই করা হচ্ছে। অনুমোদন হলে এই পেজেই আপনার পার্টনার ড্যাশবোর্ড খুলবে।',
      'We are checking your application. When it is approved, your partner dashboard opens on this page.') + '</p><p class="mute">' + T('রেফারেন্স: ', 'Reference: ') + esc(a.ref || '') + '</p>'
      + (miss ? '<p class="err">' + T('একটি ছবি আপলোড হয়নি। আমরা আপনার সাথে যোগাযোগ করব।', 'A picture did not upload. We will contact you about it.') + '</p>' : '') + '</div>');
  }
  function refused(code) { put(intro() + '<div class="af-card af-bad"><p>' + esc(errText(code)) + '</p><p><a class="btn btn-o" href="#home">' + T('হোমে ফিরে যান', 'Back to home') + '</a></p></div>'); }

  function form(st) {
    var need = !st.hasPhoto, rej = st.aff && st.aff.status === 'rejected';
    var f = function (lbl, inner, hint) { return '<label class="af-f"><span>' + lbl + ' <b class="rq">*</b></span>' + inner + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; };
    put(intro()
      + (rej ? '<div class="af-card af-bad"><p><b>' + T('আগের আবেদন গ্রহণ করা হয়নি।', 'Your earlier application was not accepted.') + '</b> ' + esc(st.aff.reason || '') + '</p><p>' + T('ঠিক করে আবার আবেদন করতে পারেন।', 'You may correct it and apply again.') + '</p></div>' : '')
      + '<form class="af-card af-form" data-af-form novalidate>'
      + '<input type="text" name="website" tabindex="-1" autocomplete="off" class="af-hp" aria-hidden="true">'
      + f(T('পুরো নাম (এনআইডি অনুযায়ী)', 'Full name (as on your NID)'), '<input name="name" required maxlength="120" value="' + esc(st.name || (who() && who().name) || '') + '">')
      + f(T('মোবাইল নম্বর', 'Mobile number'), '<input name="phone" required inputmode="tel" maxlength="14" placeholder="01XXXXXXXXX" value="' + esc(st.phone || '') + '">')
      + f(T('এলাকা / শহর', 'Area / city'), '<input name="area" required maxlength="120" placeholder="' + T('যেমন: রাজশাহী সদর', 'e.g. Rajshahi Sadar') + '">', T('যেখানে আপনি শিক্ষার্থীদের সাথে কাজ করবেন।', 'Where you will work with students.'))
      + f(T('কমিশন নেওয়ার মাধ্যম', 'How you want to be paid'), '<select name="payMethod" required><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="bank">' + T('ব্যাংক অ্যাকাউন্ট', 'Bank account') + '</option></select>')
      + f(T('পেমেন্ট নম্বর / অ্যাকাউন্টের তথ্য', 'Payment number / account details'), '<input name="payNumber" required maxlength="40">', T('ব্যাংক হলে: ব্যাংক, শাখা ও অ্যাকাউন্ট নম্বর।', 'For a bank: bank, branch and account number.'))
      + f(T('এনআইডি নম্বর', 'NID number'), '<input name="nid" required inputmode="numeric" maxlength="20">', T('১০, ১৩ বা ১৭ সংখ্যা।', '10, 13 or 17 digits.'))
      + f(T('এনআইডির সামনের ছবি', 'NID picture: front'), '<input type="file" name="nidFront" accept=".jpg,.jpeg,.png" required>', T('JPG বা PNG, ৫ এমবির কম।', 'JPG or PNG, under 5 MB.'))
      + f(T('এনআইডির পেছনের ছবি', 'NID picture: back'), '<input type="file" name="nidBack" accept=".jpg,.jpeg,.png" required>')
      + (need ? f(T('আপনার নিজের ছবি', 'A photo of yourself'), '<input type="file" name="photo" accept=".jpg,.jpeg,.png" required>', T('আপনার Google অ্যাকাউন্টে ছবি নেই, তাই এটি দরকার।', 'Your Google account has no picture, so we need this.'))
        : '<p class="af-note">' + T('প্রোফাইল ছবি হিসেবে আপনার Google অ্যাকাউন্টের ছবিটি ব্যবহার হবে।', 'Your Google account picture will be used as your profile picture.') + '</p>')
      + '<p class="af-note">' + T('আপনার এনআইডি নম্বর ও ছবি শুধু ছাত্র.com-এর অ্যাডমিন যাচাইয়ের জন্য দেখবেন। অন্য কাউকে দেখানো হয় না।', 'Your NID number and pictures are seen only by the Chaatro.com admin, for verification. They are shown to nobody else.') + '</p>'
      + '<label class="af-agree"><input type="checkbox" name="agree" required> <span>' + T('আমি নিশ্চিত করছি যে তথ্যগুলো সঠিক এবং ছাত্র.com-এর অ্যাফিলিয়েট শর্ত মেনে চলব।', 'I confirm that this information is correct and I will follow the Chaatro.com affiliate terms.') + '</span></label>'
      + '<p class="err" data-af-err role="alert"></p>'
      + '<button type="submit" class="btn btn-p btn-lg">' + T('আবেদন জমা দিন', 'Send application') + '</button></form>');
  }

  /* the partner's own page. Step 1: the state only; the link, the QR code and the earnings arrive with the next steps. */
  function dash(a) {
    put('<h1>' + T('অ্যাফিলিয়েট পার্টনার ড্যাশবোর্ড', 'Affiliate partner dashboard') + '</h1>'
      + '<div class="af-card af-ok"><h2>' + T('অভিনন্দন! আপনি অনুমোদিত পার্টনার।', 'Congratulations! You are an approved partner.') + '</h2>'
      + '<p>' + T('আপনার পার্টনার কোড: ', 'Your partner code: ') + '<b class="af-code">' + esc(a.code || '') + '</b></p>'
      + '<p class="mute">' + T('আপনার নিজস্ব লিংক, কিউআর কোড, শিক্ষার্থীর তালিকা ও কমিশনের হিসাব শীঘ্রই এখানে যুক্ত হবে।', 'Your own link, QR code, student list and commission account will be added here soon.') + '</p></div>');
  }

  function mount(kind) {
    if (!root()) return;
    if (!who()) { if (A && A.settled) { if (kind === 'dash') { location.replace('#become-affiliate'); return; } needLogin(); } else put('<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>'); return; }
    put('<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>');
    call('/api/me?aff=1').then(function (r) {
      if (!root()) return;
      if (!(r.status === 200 && r.j && r.j.ok)) { put('<div class="af-card af-bad"><p>' + esc(errText(r.j && r.j.code)) + '</p></div>'); return; }
      var st = r.j, a = st.aff || { status: 'none' };
      if (a.status === 'approved') { if (kind !== 'dash') { location.replace('#affiliate'); return; } dash(a); return; }
      if (kind === 'dash') { location.replace('#become-affiliate'); return; }
      if (a.status === 'pending') { waiting(a); return; }
      if (st.blocked) { refused(st.blocked); return; }
      form(st);
    });
  }

  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-af-form]'); if (!f) return;
    e.preventDefault();
    var er = f.querySelector('[data-af-err]'), btn = f.querySelector('button[type=submit]'), v = f.elements; er.textContent = '';
    var files = [], bad = '';
    ['nidFront', 'nidBack', 'photo'].forEach(function (k) {
      var el = v[k], fl = el && el.files && el.files[0];
      if (!fl) { if (el && el.required && !bad) bad = k === 'photo' ? 'PHOTO_REQUIRED' : 'FILES_REQUIRED'; return; }
      if (!/\.(jpe?g|png)$/i.test(fl.name) || fl.size > MAXB) { if (!bad) bad = 'BAD_FILE'; return; }
      files.push({ key: k, name: fl.name, size: fl.size, file: fl });
    });
    if (!bad && !v.agree.checked) bad = 'MUST_AGREE';
    if (bad) { er.textContent = errText(bad); return; }
    var data = { name: v.name.value.trim(), phone: v.phone.value.trim(), area: v.area.value.trim(), payMethod: v.payMethod.value, payNumber: v.payNumber.value.trim(), nid: v.nid.value.trim(), agree: true, website: v.website.value };
    btn.disabled = true; var lbl = btn.textContent; btn.textContent = T('জমা হচ্ছে…', 'Sending…');
    call('/api/forms', { type: 'affiliate', data: data, files: files.map(function (x) { return { key: x.key, name: x.name, size: x.size }; }) }).then(function (r) {
      if (!(r.status === 200 && r.j && r.j.ok)) { btn.disabled = false; btn.textContent = lbl; er.textContent = errText(r.j && (r.j.error || r.j.code)); return; }
      var ups = r.j.uploads || [];
      return Promise.all(files.map(function (x) {
        var u = ups.filter(function (y) { return y.key === x.key; })[0]; if (!u || !u.url) return false;
        var fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', x.file);
        return fetch(u.url, { method: 'PUT', body: fd }).then(function (p) { return p.ok; }).catch(function () { return false; });
      })).then(function (done) {
        var miss = done.filter(function (d) { return !d; }).length;
        waiting({ ref: r.j.ref }, miss);
        window.scrollTo(0, 0);
      });
    });
  });
  /* the account changes (login, logout, role read): draw again */
  window.addEventListener('chauth', function () { var r = root(); if (r) mount(r.getAttribute('data-kind') || 'apply'); });

  window.CHAFF = { mount: mount };
})();
