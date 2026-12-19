/* Professional services: the application page (#become-professional) and the professional's own page (#professional).
   STEP 1: applying and seeing the state of the application. Services, the calendar and bookings come in the next steps.
   Server: api/forms.js (type 'professional'), api/me.js (?pro=1), server/pro.js.
   The registration number, the ID document and the certificates go to the admin only: this page never gets them back. */
(function () {
  'use strict';
  var A = window.CHAUTH;
  function B() { return window.CH && CH.lang() === 'bn'; }
  function T(bn, en) { return B() ? bn : en; }
  function esc(s) { return window.CH ? CH.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function who() { return A && A.user && !A.provisional ? A.user : null; }
  function root() { return document.getElementById('pro-root'); }
  function put(html) { var r = root(); if (r) r.innerHTML = '<div class="af-page">' + html + '</div>'; }
  var MAXB = 5 * 1048576, LIST = [];

  var ERR = {
    INVALID: ['সব ঘর ঠিকভাবে পূরণ করুন (নাম, মোবাইল নম্বর, জেলা, বিশেষত্ব, অভিজ্ঞতার বছর, এবং নিজের সম্পর্কে অন্তত ৪০ অক্ষর)।', 'Please fill in every field correctly (name, mobile number, district, speciality, years of experience, and at least 40 characters about yourself).'],
    BAD_PROFESSION: ['তালিকা থেকে আপনার পেশা বেছে নিন।', 'Please choose your profession from the list.'],
    LICENCE_REQUIRED: ['এই পেশার জন্য রেজিস্ট্রেশন বা লাইসেন্স নম্বর দিতে হবে।', 'This profession needs your registration or licence number.'],
    FILES_REQUIRED: ['পরিচয়পত্র (এনআইডি বা পাসপোর্ট) এবং অন্তত একটি সার্টিফিকেট দিন।', 'Please add your ID document (NID or passport) and at least one certificate.'],
    PHOTO_REQUIRED: ['আপনার Google অ্যাকাউন্টে ছবি নেই। নিজের একটি ছবি দিন।', 'Your Google account has no picture. Please add a photo of yourself.'],
    BAD_FILE: ['ফাইল PDF, JPG বা PNG হতে হবে (ছবি JPG বা PNG) এবং ৫ এমবির কম।', 'Files must be PDF, JPG or PNG (the photo JPG or PNG) and smaller than 5 MB.'],
    MUST_AGREE: ['শর্তে সম্মতি দিন।', 'Please accept the terms.'],
    CLOSED: ['প্রফেশনাল সার্ভিস এখনো চালু হয়নি। শিগগিরই আসছে।', 'Professional services are not open yet. Coming soon.'],
    ALREADY_APPLIED: ['আপনার একটি আবেদন আগে থেকেই জমা আছে।', 'You already have an application with us.'],
    ALREADY_PROFESSIONAL: ['আপনি ইতিমধ্যে একজন অনুমোদিত প্রফেশনাল।', 'You are already an approved professional.'],
    ROLE_CANNOT_APPLY: ['এই অ্যাকাউন্ট দিয়ে প্রফেশনাল হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'This account cannot become a professional. Please use a separate Google account.'],
    MENTOR_CANNOT_APPLY: ['মেন্টর অ্যাকাউন্ট দিয়ে প্রফেশনাল হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'A mentor account cannot become a professional. Please use a separate Google account.'],
    AFFILIATE_CANNOT_APPLY: ['অ্যাফিলিয়েট পার্টনার অ্যাকাউন্ট দিয়ে প্রফেশনাল হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'An affiliate partner account cannot become a professional. Please use a separate Google account.'],
    TOO_MANY: ['অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।', 'Too many tries. Please try again later.'],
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
  /* one file to its upload address: with the type the server named, and tried again when the connection drops */
  function putFile(url, file, mime, n) {
    n = n || 0;
    var fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', mime && file.type !== mime ? new Blob([file], { type: mime }) : file, file.name);
    return fetch(url, { method: 'PUT', body: fd }).then(function (p) {
      if (p.ok) return true;
      if (p.status >= 400 && p.status < 500 && p.status !== 408 && p.status !== 429) return p.text().then(function (t) { return n > 0 && /exist|duplicate/i.test(t); }, function () { return false; });
      throw new Error('again');
    }).catch(function () { return n >= 2 ? false : new Promise(function (ok) { setTimeout(ok, 900 * (n + 1)); }).then(function () { return putFile(url, file, mime, n + 1); }); });
  }
  function profName(id) { var p = LIST.filter(function (x) { return x.id === id; })[0]; return p ? T(p.bn, p.en) : id; }

  var intro = function () {
    return '<h1>' + T('ছাত্র.com-এ প্রফেশনাল হিসেবে যোগ দিন', 'Join Chaatro.com as a professional') + '</h1>'
      + '<p class="af-lead">' + T('ডাক্তার, ইঞ্জিনিয়ার, সাইকোলজিস্ট, ডিজিটাল মার্কেটার বা অন্য পেশার মানুষ এখানে নিজের সার্ভিস দিতে পারেন। মানুষ আপনার সময় বুক করে অনলাইনে পরামর্শ নেবে।',
        'Doctors, engineers, psychologists, digital marketers and other professionals can offer their services here. People book your time and meet you online.') + '</p>';
  };
  function needLogin() {
    put(intro() + '<div class="af-card"><p>' + T('আবেদন করতে আগে Google দিয়ে লগইন করুন। মেন্টর বা অ্যাফিলিয়েট অ্যাকাউন্ট নয়, আলাদা একটি অ্যাকাউন্ট ব্যবহার করুন।', 'Log in with Google first to apply. Use a separate account, not a mentor or affiliate account.')
      + '</p><button type="button" class="btn btn-p btn-lg" data-google>' + T('Google দিয়ে লগইন করুন', 'Log in with Google') + '</button></div>');
  }
  function closed() { put(intro() + '<div class="af-card"><h2>' + T('শিগগিরই আসছে', 'Coming soon') + '</h2><p>' + errText('CLOSED') + '</p></div>'); }
  function refused(code) { put(intro() + '<div class="af-card af-bad"><p>' + esc(errText(code)) + '</p></div>'); }
  function waiting(a, miss) {
    put('<h1>' + T('আবেদন জমা হয়েছে', 'Application received') + '</h1><div class="af-card af-ok"><p>' + T('আপনার রেফারেন্স: ', 'Your reference: ') + '<b class="af-code">' + esc(a.ref || '') + '</b></p><p>'
      + T('আমরা আপনার তথ্য ও কাগজপত্র যাচাই করছি। সিদ্ধান্ত হলে ইমেইলে জানাব।', 'We are checking your details and documents. We will e-mail you when it is decided.') + '</p>'
      + (miss ? '<p class="err" role="alert">' + T(miss + 'টি ফাইল আপলোড হয়নি। রেফারেন্স নম্বরসহ ফাইলগুলো সাপোর্টে পাঠান।', miss + ' file(s) did not upload. Please send them to Support with your reference.') + '</p>' : '') + '</div>');
  }
  function approved(a) {
    put('<h1>' + T('আপনি একজন অনুমোদিত প্রফেশনাল', 'You are an approved professional') + '</h1><div class="af-card af-ok"><p>' + esc(a.name || '') + (a.profession ? ' · ' + esc(profName(a.profession)) : '') + '</p><p>'
      + T('আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে। সার্ভিস যোগ করা, সময়সূচি ঠিক করা ও বুকিং নেওয়ার ব্যবস্থা শিগগিরই এই পেজে চালু হবে। চালু হলে আমরা ইমেইলে জানাব।',
        'Your account is approved. Adding your services, setting your hours and taking bookings will open on this page soon. We will e-mail you when it does.') + '</p></div>');
  }
  function form(st) {
    var rej = st.pro && st.pro.status === 'rejected';
    var opts = '<option value="">' + T('— বেছে নিন —', '— Choose —') + '</option>' + LIST.map(function (p) { return '<option value="' + esc(p.id) + '" data-lic="' + esc(p.licence || '') + '">' + esc(T(p.bn, p.en)) + '</option>'; }).join('');
    function f(name, bn, en, attrs, hint) { return '<label class="af-f"><span>' + T(bn, en) + '</span><input name="' + name + '" ' + attrs + '>' + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
    function up(name, bn, en, accept, req, multi, hint) { return '<label class="af-f"><span>' + T(bn, en) + '</span><input type="file" name="' + name + '" accept="' + accept + '"' + (req ? ' required' : '') + (multi ? ' multiple' : '') + '><small>' + hint + '</small></label>'; }
    put(intro()
      + (rej ? '<div class="af-card af-bad"><p><b>' + T('আগের আবেদনটি গ্রহণ করা যায়নি।', 'Your earlier application was not accepted.') + '</b></p><p>' + T('কারণ: ', 'Reason: ') + esc(st.pro.reason || '') + '</p><p>' + T('ঠিক করে আবার আবেদন করতে পারেন।', 'You may correct it and apply again.') + '</p></div>' : '')
      + '<div class="af-card"><form class="af-form" data-pro-form novalidate>'
      + f('name', 'পুরো নাম', 'Full name', 'required maxlength="120" autocomplete="name" value="' + esc(st.name || '') + '"')
      + f('phone', 'মোবাইল নম্বর', 'Mobile number', 'required inputmode="tel" maxlength="14" placeholder="01XXXXXXXXX" value="' + esc(st.phone || '') + '"')
      + f('district', 'জেলা / শহর', 'District / city', 'required maxlength="80"')
      + '<label class="af-f"><span>' + T('পেশা', 'Profession') + '</span><select name="profession" required>' + opts + '</select></label>'
      + f('specialty', 'বিশেষত্ব / কোন বিষয়ে সেবা দেবেন', 'Speciality / what you will help with', 'required maxlength="160"', T('যেমন: শিশু স্বাস্থ্য, স্ট্রাকচারাল ডিজাইন, ফেসবুক বিজ্ঞাপন', 'For example: child health, structural design, Facebook advertising'))
      + '<label class="af-f" data-pro-lic hidden><span data-pro-liclabel></span><input name="licence" maxlength="60"><small>' + T('শুধু যাচাইয়ের জন্য। এটি কোথাও প্রকাশ করা হয় না।', 'For checking only. It is never published.') + '</small></label>'
      + f('years', 'অভিজ্ঞতা (বছর)', 'Experience (years)', 'required type="number" min="0" max="70" inputmode="numeric"')
      + '<label class="af-f"><span>' + T('নিজের সম্পর্কে', 'About you') + '</span><textarea name="bio" rows="5" maxlength="1200" required></textarea><small>' + T('আপনার কাজ, অভিজ্ঞতা ও কীভাবে সাহায্য করতে পারেন (অন্তত ৪০ অক্ষর)।', 'Your work, your experience and how you can help (at least 40 characters).') + '</small></label>'
      + up('idDoc', 'পরিচয়পত্র (এনআইডি বা পাসপোর্ট)', 'ID document (NID or passport)', '.pdf,.jpg,.jpeg,.png', true, false, T('PDF, JPG বা PNG, সর্বোচ্চ ৫ এমবি। শুধু যাচাইয়ের জন্য।', 'PDF, JPG or PNG, up to 5 MB. For checking only.'))
      + up('cert', 'সার্টিফিকেট / ডিগ্রি / লাইসেন্স', 'Certificates / degree / licence', '.pdf,.jpg,.jpeg,.png', true, true, T('অন্তত ১টি, সর্বোচ্চ ৩টি ফাইল। প্রতিটি ৫ এমবির কম।', 'At least 1, at most 3 files. Each under 5 MB.'))
      + up('photo', st.hasPhoto ? 'নিজের ছবি (ঐচ্ছিক)' : 'নিজের ছবি', st.hasPhoto ? 'Your photo (optional)' : 'Your photo', '.jpg,.jpeg,.png', !st.hasPhoto, false, st.hasPhoto ? T('না দিলে আপনার Google অ্যাকাউন্টের ছবি ব্যবহার হবে।', 'If you add none, your Google account picture is used.') : T('JPG বা PNG, সর্বোচ্চ ৫ এমবি।', 'JPG or PNG, up to 5 MB.'))
      + '<input class="af-hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">'
      + '<label class="af-agree"><input type="checkbox" name="agree"><span>' + T('আমি নিশ্চিত করছি যে উপরের তথ্য সত্য, এবং আমার পেশায় সেবা দেওয়ার বৈধ যোগ্যতা আমার আছে। ছাত্র.com-এর শর্তাবলি আমি মানি।', 'I confirm that the details above are true and that I am properly qualified to practise my profession. I accept the Chaatro.com terms.') + '</span></label>'
      + '<p class="err" data-pro-err role="alert"></p><div><button class="btn btn-p" type="submit">' + T('আবেদন জমা দিন', 'Send application') + '</button></div>'
      + '<p class="af-note">' + T('মেন্টর বা অ্যাফিলিয়েট অ্যাকাউন্ট দিয়ে প্রফেশনাল হওয়া যায় না; আলাদা Google অ্যাকাউন্ট লাগে।', 'A mentor or affiliate account cannot be a professional; a separate Google account is needed.') + '</p></form></div>');
  }
  /* the registration number box shows only for a profession that has one */
  document.addEventListener('change', function (e) {
    var s = e.target.closest && e.target.closest('form[data-pro-form] select[name=profession]'); if (!s) return;
    var lic = s.options[s.selectedIndex] ? s.options[s.selectedIndex].getAttribute('data-lic') || '' : '', box = s.form.querySelector('[data-pro-lic]');
    box.hidden = !lic; box.querySelector('[data-pro-liclabel]').textContent = lic; if (!lic) box.querySelector('input').value = '';
  });

  function mount(kind) {
    if (!root()) return;
    if (!who()) { if (A && A.settled) { if (kind === 'me') { location.replace('#become-professional'); return; } needLogin(); } else put('<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>'); return; }
    put('<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>');
    call('/api/me?pro=1').then(function (r) {
      if (!root()) return;
      if (!(r.status === 200 && r.j && r.j.ok)) { put('<div class="af-card af-bad"><p>' + esc(errText(r.j && r.j.code)) + '</p></div>'); return; }
      var st = r.j, a = st.pro || { status: 'none' }; LIST = st.professions || [];
      if (a.status === 'approved') { if (kind !== 'me') { location.replace('#professional'); return; } approved(a); return; }
      if (kind === 'me') { location.replace('#become-professional'); return; }
      if (a.status === 'pending') { waiting(a); return; }
      if (st.blocked) { refused(st.blocked); return; }
      if (!st.open) { closed(); return; }
      form(st);
    });
  }

  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-pro-form]'); if (!f) return;
    e.preventDefault();
    var er = f.querySelector('[data-pro-err]'), btn = f.querySelector('button[type=submit]'), v = f.elements; er.textContent = '';
    var files = [], bad = '';
    [['idDoc', /\.(pdf|jpe?g|png)$/i, 1], ['cert', /\.(pdf|jpe?g|png)$/i, 3], ['photo', /\.(jpe?g|png)$/i, 1]].forEach(function (k) {
      var el = v[k[0]], list = el && el.files ? Array.prototype.slice.call(el.files) : [];
      if (!list.length) { if (el && el.required && !bad) bad = k[0] === 'photo' ? 'PHOTO_REQUIRED' : 'FILES_REQUIRED'; return; }
      if (list.length > k[2]) { if (!bad) bad = 'BAD_FILE'; return; }
      list.forEach(function (fl) { if (!k[1].test(fl.name) || fl.size > MAXB) { if (!bad) bad = 'BAD_FILE'; return; } files.push({ key: k[0], name: fl.name, size: fl.size, file: fl }); });
    });
    var sel = v.profession, lic = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].getAttribute('data-lic') || '' : '';
    if (!bad && !sel.value) bad = 'BAD_PROFESSION';
    if (!bad && lic && v.licence.value.trim().length < 3) bad = 'LICENCE_REQUIRED';
    if (!bad && (v.name.value.trim().length < 3 || v.district.value.trim().length < 2 || v.specialty.value.trim().length < 3 || v.years.value === '' || v.bio.value.trim().length < 40)) bad = 'INVALID';
    if (!bad && !v.agree.checked) bad = 'MUST_AGREE';
    if (bad) { er.textContent = errText(bad); return; }
    var data = { name: v.name.value.trim(), phone: v.phone.value.trim(), district: v.district.value.trim(), profession: sel.value, specialty: v.specialty.value.trim(), licence: v.licence.value.trim(),
      years: Number(v.years.value), bio: v.bio.value.trim(), agree: true, website: v.website.value };
    btn.disabled = true; var lbl = btn.textContent; btn.textContent = T('জমা হচ্ছে…', 'Sending…');
    call('/api/forms', { type: 'professional', data: data, files: files.map(function (x) { return { key: x.key, name: x.name, size: x.size }; }) }).then(function (r) {
      if (!(r.status === 200 && r.j && r.j.ok)) { btn.disabled = false; btn.textContent = lbl; er.textContent = errText(r.j && (r.j.error || r.j.code)); return; }
      var ups = (r.j.uploads || []).slice();
      /* uploads come back in the order the files were sent: one address per file, two certificates get two addresses */
      return Promise.all(files.map(function (x, i) { var u = ups[i]; if (!u || !u.url || u.key !== x.key) return false; return putFile(u.url, x.file, u.mime); })).then(function (done) {
        waiting({ ref: r.j.ref }, done.filter(function (d) { return !d; }).length);
        window.scrollTo(0, 0);
      });
    });
  });
  /* the account changes (login, logout, role read): draw again */
  window.addEventListener('chauth', function () { var r = root(); if (r) mount(r.getAttribute('data-kind') || 'apply'); });
  window.CHPRO = { mount: mount };
})();
