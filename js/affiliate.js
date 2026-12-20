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
    BAD_MGR_CODE: ['ম্যানেজার কোডটি সঠিক নয়। ঠিক করে লিখুন, অথবা ঘরটি খালি রাখুন।', 'That manager code is not right. Correct it, or leave the box empty.'],
    ALREADY_APPLIED: ['আপনার একটি আবেদন আগে থেকেই জমা আছে।', 'You already have an application with us.'],
    ALREADY_AFFILIATE: ['আপনি ইতিমধ্যে একজন অ্যাফিলিয়েট পার্টনার।', 'You are already an affiliate partner.'],
    ROLE_CANNOT_APPLY: ['এই অ্যাকাউন্ট দিয়ে অ্যাফিলিয়েট হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'This account cannot become an affiliate. Please use a separate Google account.'],
    MENTOR_CANNOT_APPLY: ['মেন্টর অ্যাকাউন্ট দিয়ে অ্যাফিলিয়েট হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'A mentor account cannot become an affiliate. Please use a separate Google account.'],
    STUDENT_CANNOT_APPLY: ['যে অ্যাকাউন্ট দিয়ে কোর্স কেনা হয়েছে সেটি দিয়ে অ্যাফিলিয়েট হওয়া যায় না। আলাদা একটি Google অ্যাকাউন্ট ব্যবহার করুন।', 'An account that has bought a course cannot become an affiliate. Please use a separate Google account.'],
    TOO_MANY: ['অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।', 'Too many tries. Please try again later.'],
    NOT_PARTNER: ['এই পেজ শুধু অনুমোদিত অ্যাফিলিয়েট পার্টনারদের জন্য।', 'This page is for approved affiliate partners only.'],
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
  /* ---------- the affiliate terms (shown on #affiliate-terms and inside the application form). The numbers come from the owner's rules;
     the default rate, the smallest withdrawal and the withdrawal days are set by the admin and may differ per partner. ---------- */
  var TERMS = [
    ['কে অ্যাফিলিয়েট পার্টনার হতে পারেন', 'Who can be an affiliate partner',
      ['১৮ বছর বা তার বেশি বয়সী, বৈধ জাতীয় পরিচয়পত্র (এনআইডি) আছে এমন ব্যক্তি।', 'আবেদন ছাত্র.com যাচাই করে অনুমোদন করলে তবেই আপনি পার্টনার হবেন।', 'মেন্টর বা স্টুডেন্ট অ্যাকাউন্ট দিয়ে অ্যাফিলিয়েট হওয়া যায় না; আলাদা একটি Google অ্যাকাউন্ট লাগবে। অ্যাফিলিয়েট অ্যাকাউন্ট দিয়ে কোর্স কেনা বা মেন্টর আবেদন করা যায় না।'],
      ['A person aged 18 or over with a valid National ID (NID).', 'You become a partner only after Chaatro.com has checked and approved your application.', 'A mentor or student account cannot be an affiliate; a separate Google account is needed. An affiliate account cannot buy a course or apply as a mentor.']],
    ['আপনার লিংক ও কিউআর কোড', 'Your link and QR code',
      ['অনুমোদনের পর আপনি একটি নিজস্ব লিংক ও কিউআর কোড পাবেন।', 'কোনো শিক্ষার্থী আপনার লিংক বা কিউআর দিয়ে ছাত্র.com-এ ঢুকে লগইন করলে সে আপনার শিক্ষার্থী হিসেবে গণ্য হবে। শিক্ষার্থী আগে অন্য পার্টনারের মাধ্যমে এলে সে ওই পার্টনারেরই থাকবে।', 'শিক্ষার্থী লিংক খুলে লগইন না করলে, বা পরে অন্য ফোন/ব্রাউজার থেকে এলে তাকে আপনার সাথে মেলানো সম্ভব নাও হতে পারে।'],
      ['After approval you get your own link and QR code.', 'A student who opens your link or QR code and logs in to Chaatro.com counts as your student. A student who first came through another partner stays with that partner.', 'If a student opens the link without logging in, or comes back later from another phone or browser, we may not be able to match them to you.']],
    ['কমিশন', 'Commission',
      ['কমিশন হিসাব হয় আপনার শিক্ষার্থীর প্রথম পেমেন্টে সে আসলে যত টাকা পরিশোধ করেছে তার উপর। কিস্তিতে কেনা কোর্সে শুধু প্রথম কিস্তি ধরা হয়।', 'কমিশনের হার আপনার ড্যাশবোর্ডে দেখানো থাকে (সাধারণ হার ৫%)। ছাত্র.com পার্টনারভেদে বা সময়ের সাথে হার বদলাতে পারে; বদল শুধু পরের বিক্রিতে প্রযোজ্য।', 'ফ্রি কোর্সে ভর্তি বা শিক্ষার্থীর পরের কেনাকাটায় কমিশন নেই।', 'কোনো পেমেন্ট রিফান্ড হলে তার কমিশন বাদ যায় (আংশিক রিফান্ডে আনুপাতিক)। কমিশন তোলার পর রিফান্ড হলে তা পরের কমিশন থেকে সমন্বয় হবে।'],
      ['Commission is counted on what your student actually paid in their first payment. For a course bought in instalments only the first instalment counts.', 'Your rate is shown on your dashboard (the usual rate is 5%). Chaatro.com may change the rate per partner or over time; a change applies to later sales only.', 'A free enrolment and a student\'s later purchases earn no commission.', 'If a payment is refunded its commission is taken back (in proportion for a part refund). If the refund comes after you withdrew the commission, it is set off against your later commission.']],
    ['কমিশন উত্তোলন', 'Withdrawing commission',
      ['মাসে একবার, মাসের প্রথম সপ্তাহে ড্যাশবোর্ড থেকে উত্তোলনের অনুরোধ করা যায়। সর্বনিম্ন পরিমাণ ড্যাশবোর্ডে দেখানো থাকে (সাধারণত ৳২০০)।', 'আবেদনে দেওয়া bKash/Nagad/Rocket নম্বর বা ব্যাংক অ্যাকাউন্টে টাকা পাঠানো হয়। তথ্য ভুল হলে তার দায় পার্টনারের। নম্বর বদলাতে হলে ছাত্র.com-কে জানান।', 'প্রযোজ্য কর বা চার্জ থাকলে তা পার্টনারের।'],
      ['Once a month, in the first week of the month, you can ask for a withdrawal from your dashboard. The smallest amount is shown on the dashboard (usually ৳200).', 'The money is sent to the bKash / Nagad / Rocket number or bank account given in your application. A wrong detail is the partner\'s responsibility. To change it, tell Chaatro.com.', 'Any tax or charge that applies is the partner\'s.']],
    ['যা করা যাবে না', 'What is not allowed',
      ['ছাত্র.com, কোর্স, ফি বা ফলাফল নিয়ে মিথ্যা বা বাড়িয়ে বলা, বা ছাত্র.com যা দেয়নি এমন ছাড়/অফারের প্রতিশ্রুতি দেওয়া।', 'নিজের লিংকে নিজে বা ভুয়া অ্যাকাউন্ট দিয়ে কেনা, বা শিক্ষার্থীর হয়ে তার অজান্তে অ্যাকাউন্ট খোলা বা পেমেন্ট করা।', 'শিক্ষার্থী বা অভিভাবকের কাছ থেকে নগদ টাকা নেওয়া। সব পেমেন্ট শুধু ছাত্র.com ওয়েবসাইটে হবে।', 'নিজেকে ছাত্র.com-এর কর্মী বা প্রতিনিধি হিসেবে পরিচয় দেওয়া, স্প্যাম করা, বা ছাত্র.com-এর নাম/লোগো অনুমতি ছাড়া বিজ্ঞাপনে ব্যবহার করা।'],
      ['Saying anything false or exaggerated about Chaatro.com, its courses, fees or results, or promising a discount or offer Chaatro.com has not given.', 'Buying through your own link, using fake accounts, or opening an account or paying for a student without their knowledge.', 'Taking cash from a student or guardian. Every payment is made on the Chaatro.com website only.', 'Presenting yourself as an employee or agent of Chaatro.com, spamming, or using the Chaatro.com name or logo in advertising without permission.']],
    ['তথ্য ও গোপনীয়তা', 'Information and privacy',
      ['আপনার এনআইডি নম্বর ও ছবি শুধু যাচাইয়ের জন্য নেওয়া হয় এবং শুধু ছাত্র.com-এর অনুমোদিত অ্যাডমিন দেখেন।', 'আপনি আপনার শিক্ষার্থীর শুধু নাম ও কেনা কোর্স দেখতে পাবেন; ফোন নম্বর বা ইমেইল নয়। এই তথ্য অন্য কোনো কাজে ব্যবহার করা যাবে না।'],
      ['Your NID number and pictures are taken for verification only and are seen only by authorised Chaatro.com admins.', 'You see only your students\' names and the courses they bought; no phone number or e-mail. You may not use this information for anything else.']],
    ['পার্টনারশিপ শেষ করা ও পরিবর্তন', 'Ending the partnership and changes',
      ['আপনি যেকোনো সময় পার্টনারশিপ শেষ করতে পারেন। শর্ত ভঙ্গ বা প্রতারণা হলে ছাত্র.com পার্টনারশিপ বাতিল করতে এবং সংশ্লিষ্ট কমিশন আটকে রাখতে পারে।', 'পার্টনারশিপ শেষ হলে নতুন শিক্ষার্থী বা কমিশন যোগ হবে না।', 'অ্যাফিলিয়েট পার্টনার ছাত্র.com-এর কর্মী নন; এটি চাকরি বা এজেন্সি চুক্তি নয়।', 'ছাত্র.com এই শর্ত হালনাগাদ করতে পারে; হালনাগাদ শর্ত এই পেজে থাকবে।'],
      ['You may end the partnership at any time. For a breach of these terms or fraud, Chaatro.com may end the partnership and hold back the commission concerned.', 'When the partnership ends, no new students or commission are added.', 'An affiliate partner is not an employee of Chaatro.com; this is not an employment or agency contract.', 'Chaatro.com may update these terms; the updated terms will be on this page.']]
  ];
  function termsHtml() {
    return TERMS.map(function (t, i) { return '<h3>' + (window.CH ? CH.num(i + 1) : i + 1) + '. ' + T(t[0], t[1]) + '</h3><ul>' + (B() ? t[2] : t[3]).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }).join('');
  }
  function termsPage() {
    put('<h1>' + T('অ্যাফিলিয়েট পার্টনারের শর্তাবলি', 'Affiliate partner terms') + '</h1><div class="af-card af-terms">' + termsHtml()
      + '<p class="af-note">' + T('প্রশ্ন থাকলে লিখুন: hello@chaatro.com', 'Questions? Write to hello@chaatro.com') + '</p></div><p><a class="btn btn-o" href="#become-affiliate">' + T('আবেদন পেজে ফিরে যান', 'Back to the application page') + '</a></p>');
  }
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
      + '<label class="af-f"><span>' + T('ম্যানেজার কোড (থাকলে)', 'Manager code (if you have one)') + '</span><input name="mcode" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="MG······" value="' + esc(st.mgr ? mgrCode() : '') + '">'
        + '<small data-af-mgrnote>' + (st.mgr ? T('আপনার ম্যানেজার: ', 'Your manager: ') + '<b>' + esc(st.mgr.name) + '</b>' + (st.mgr.area ? ' (' + esc(st.mgr.area) + ')' : '') : T('কোনো অ্যাফিলিয়েট ম্যানেজার আপনাকে কোড দিয়ে থাকলে এখানে লিখুন। না থাকলে খালি রাখুন।', 'If an affiliate manager gave you a code, type it here. Otherwise leave it empty.')) + '</small></label>'
      + f(T('এনআইডি নম্বর', 'NID number'), '<input name="nid" required inputmode="numeric" maxlength="20">', T('১০, ১৩ বা ১৭ সংখ্যা।', '10, 13 or 17 digits.'))
      + f(T('এনআইডির সামনের ছবি', 'NID picture: front'), '<input type="file" name="nidFront" accept=".jpg,.jpeg,.png" required>', T('JPG বা PNG, ৫ এমবির কম।', 'JPG or PNG, under 5 MB.'))
      + f(T('এনআইডির পেছনের ছবি', 'NID picture: back'), '<input type="file" name="nidBack" accept=".jpg,.jpeg,.png" required>')
      + (need ? f(T('আপনার নিজের ছবি', 'A photo of yourself'), '<input type="file" name="photo" accept=".jpg,.jpeg,.png" required>', T('আপনার Google অ্যাকাউন্টে ছবি নেই, তাই এটি দরকার।', 'Your Google account has no picture, so we need this.'))
        : '<p class="af-note">' + T('প্রোফাইল ছবি হিসেবে আপনার Google অ্যাকাউন্টের ছবিটি ব্যবহার হবে।', 'Your Google account picture will be used as your profile picture.') + '</p>')
      + '<p class="af-note">' + T('আপনার এনআইডি নম্বর ও ছবি শুধু ছাত্র.com-এর অ্যাডমিন যাচাইয়ের জন্য দেখবেন। অন্য কাউকে দেখানো হয় না।', 'Your NID number and pictures are seen only by the Chaatro.com admin, for verification. They are shown to nobody else.') + '</p>'
      + '<details class="af-terms af-det2"><summary>' + T('অ্যাফিলিয়েট পার্টনারের শর্তাবলি পড়ুন', 'Read the affiliate partner terms') + '</summary>' + termsHtml() + '</details>'
      + '<label class="af-agree"><input type="checkbox" name="agree" required> <span>' + T('আমি নিশ্চিত করছি যে তথ্যগুলো সঠিক এবং উপরের অ্যাফিলিয়েট শর্তাবলি পড়ে মেনে নিচ্ছি।', 'I confirm that this information is correct and that I have read and accept the affiliate partner terms above.') + '</span></label>'
      + '<p class="err" data-af-err role="alert"></p>'
      + '<button type="submit" class="btn btn-p btn-lg">' + T('আবেদন জমা দিন', 'Send application') + '</button></form>');
  }

  /* ---------- the partner's own page: link, QR code, figures, students and what they bought ---------- */
  var money = function (x) { return '৳' + (window.CH ? CH.num(Math.round(Number(x) || 0).toLocaleString('en-US')) : Math.round(Number(x) || 0)); };
  var num = function (x) { return window.CH ? CH.num(x) : String(x); };
  var day = function (iso) { return iso ? new Date(iso).toLocaleDateString(T('bn-BD', 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  var linkOf = function (code) { return location.origin + '/?a=' + encodeURIComponent(code); };
  var WERR = function (c) { var M = { BELOW_MIN: T('পরিমাণ সর্বনিম্ন সীমার কম।', 'The amount is below the smallest withdrawal.'), OVER_BALANCE: T('পরিমাণ আপনার ব্যালেন্সের বেশি।', 'The amount is more than your balance.'), BAD_AMOUNT: T('সঠিক পরিমাণ লিখুন।', 'Please enter a valid amount.'),
    WINDOW_CLOSED: T('এখন উত্তোলনের সময় নয়।', 'Withdrawals are not open now.'), ONCE_A_MONTH: T('এই মাসে একবার অনুরোধ করা হয়েছে।', 'You have already asked this month.'), PENDING_EXISTS: T('একটি অনুরোধ অপেক্ষায় আছে।', 'A request is already waiting.') }; return M[c] || errText(c); };
  var QRL = null;
  function qrLib() { return QRL || (QRL = new Promise(function (res) { if (window.qrcode) return res(true); var sc = document.createElement('script'); sc.src = 'js/vendor/qrcode.js'; sc.onload = function () { res(true); }; sc.onerror = function () { res(false); }; document.head.appendChild(sc); })); }
  var BN = null, BNL = null;
  function bnLib() { return BNL || (BNL = qrLib().then(function (ok) { if (!ok) return false; if (window.CHBANNER) return true; return new Promise(function (res) { var sc = document.createElement('script'); sc.src = 'js/affiliate-banner.js'; sc.onload = function () { res(!!window.CHBANNER); }; sc.onerror = function () { res(false); }; document.head.appendChild(sc); }); })); }
  /* draws a partner's QR on the given canvas; the admin panel uses this very function, so its QR is the partner's own */
  function drawQrOn(cv, code) { return drawQrText(cv, linkOf(code)); }
  function drawQrText(cv, text) {
    return qrLib().then(function (ok) {
      if (!cv || !ok || !window.qrcode) return false;
      var q = window.qrcode(0, 'M'); q.addData(text); q.make();
      var nm = q.getModuleCount(), cell = 8, pad = 4 * cell, size = nm * cell + pad * 2; cv.width = cv.height = size;
      var c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, size, size); c.fillStyle = '#111';
      for (var r = 0; r < nm; r++) for (var k = 0; k < nm; k++) if (q.isDark(r, k)) c.fillRect(pad + k * cell, pad + r * cell, cell, cell);
      cv.setAttribute('data-ready', '1'); return true;
    });
  }
  function drawQr(code) { return drawQrOn(document.querySelector('canvas[data-af-qr]'), code); }
  function savePng(cv, file) { var a2 = document.createElement('a'); a2.download = file; a2.href = cv.toDataURL('image/png'); document.body.appendChild(a2); a2.click(); a2.remove(); }
  var PAYN = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank: 'Bank' };
  /* the withdrawal card: balance, the request button (or why it is closed now) and the earlier requests */
  function wcard(d) {
    var b = d.balance || { earned: 0, paid: 0, waiting: 0, available: 0 }, why = d.cannotAsk || '';
    var WHY = {
      PENDING_EXISTS: T('আপনার একটি উত্তোলনের অনুরোধ অপেক্ষায় আছে।', 'You have a withdrawal request waiting.'),
      ONCE_A_MONTH: T('এই মাসে একবার উত্তোলনের অনুরোধ করা হয়েছে। পরের মাসে আবার করতে পারবেন।', 'You have already asked this month. You can ask again next month.'),
      WINDOW_CLOSED: T('উত্তোলনের অনুরোধ করা যায় প্রতি মাসের প্রথম ', 'Withdrawals can be asked in the first ') + num(d.payDays) + T(' দিনে।', ' days of each month.'),
      BELOW_MIN: T('সর্বনিম্ন ', 'You need at least ') + money(d.minPayout) + T(' জমা হলে উত্তোলন করা যাবে।', ' to withdraw.')
    };
    var st = function (p) { return p.status === 'paid' ? '<span class="af-st ok">' + T('পরিশোধিত', 'Paid') + '</span>' : p.status === 'rejected' ? '<span class="af-st bad">' + T('বাতিল', 'Rejected') + '</span>' : '<span class="af-st warn">' + T('অপেক্ষায়', 'Waiting') + '</span>'; };
    var hist = (d.payouts || []).length ? '<div class="tbl-w"><table class="ptbl"><thead><tr><th>' + T('তারিখ', 'Date') + '</th><th>' + T('পরিমাণ', 'Amount') + '</th><th>' + T('অবস্থা', 'Status') + '</th><th>' + T('তথ্য', 'Details') + '</th></tr></thead><tbody>'
      + d.payouts.map(function (p) { return '<tr><td>' + esc(day(p.at)) + '</td><td><b>' + money(p.amount) + '</b></td><td>' + st(p) + '</td><td><small>' + esc(p.status === 'paid' ? T('রেফারেন্স: ', 'Reference: ') + p.ref : p.status === 'rejected' ? p.reason : (PAYN[p.payMethod] || p.payMethod) + ' · ' + p.payNumber) + '</small></td></tr>'; }).join('') + '</tbody></table></div>' : '';
    return '<div class="af-card"><h2>' + T('কমিশন উত্তোলন', 'Withdraw commission') + '</h2>'
      + '<div class="af-kpis">' + '<div class="af-kpi"><small>' + T('এখন তোলা যাবে', 'Available now') + '</small><b>' + money(b.available) + '</b></div>'
      + '<div class="af-kpi"><small>' + T('অনুরোধ অপেক্ষায়', 'Waiting') + '</small><b>' + money(b.waiting) + '</b></div><div class="af-kpi"><small>' + T('এ পর্যন্ত পেয়েছেন', 'Paid to you so far') + '</small><b>' + money(b.paid) + '</b></div></div>'
      + '<p class="mute">' + T('টাকা যাবে: ', 'Paid to: ') + '<b>' + esc(PAYN[d.payMethod] || d.payMethod || '') + ' · ' + esc(d.payNumber || '') + '</b></p>'
      + (why ? '<p class="af-note">' + esc(WHY[why] || '') + '</p>'
        : '<div class="af-link"><input type="number" data-af-amt min="' + esc(d.minPayout) + '" max="' + esc(b.available) + '" step="1" value="' + esc(Math.floor(b.available)) + '" aria-label="' + T('পরিমাণ', 'Amount') + '"><button type="button" class="btn btn-p btn-sm" data-af-wd>' + T('উত্তোলনের অনুরোধ করুন', 'Ask for withdrawal') + '</button></div><p class="err" data-af-werr role="alert"></p>')
      + '<p class="af-note">' + T('মাসে একবার, প্রথম ', 'Once a month, in the first ') + num(d.payDays) + T(' দিনে অনুরোধ করা যায়। সর্বনিম্ন ', ' days. Smallest amount ') + money(d.minPayout) + T('। অ্যাডমিন টাকা পাঠিয়ে “পরিশোধিত” চিহ্ন দেবেন।', '. The admin sends the money and marks it Paid.') + '</p>' + hist + '</div>';
  }
  function dash(a) {
    if (TAB === 'manager') { mgrDash(); return; }
    put('<h1>' + T('অ্যাফিলিয়েট পার্টনার ড্যাশবোর্ড', 'Affiliate partner dashboard') + '</h1><p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>');
    call('/api/me?affdash=1').then(function (r) {
      if (!root()) return;
      if (!(r.status === 200 && r.j && r.j.ok)) { put('<div class="af-card af-bad"><p>' + esc(errText(r.j && r.j.code)) + '</p></div>'); return; }
      var d = r.j, link = linkOf(d.code);
      if (TAB !== 'partner') return;
      var kpi = function (l, v, s) { return '<div class="af-kpi"><small>' + l + '</small><b>' + v + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div>'; };
      var earn = d.earnings.length ? '<div class="tbl-w"><table class="ptbl"><thead><tr><th>' + T('শিক্ষার্থী', 'Student') + '</th><th>' + T('কোর্স', 'Course') + '</th><th>' + T('পরিশোধ', 'Paid') + '</th><th>' + T('আপনার কমিশন', 'Your commission') + '</th><th>' + T('তারিখ', 'Date') + '</th></tr></thead><tbody>'
        + d.earnings.map(function (e) { return '<tr><td><b>' + esc(e.name) + '</b></td><td>' + esc(e.product) + '</td><td>' + money(e.amount) + (e.refunded > 0 ? '<br><small class="err">' + T('রিফান্ড: ', 'Refunded: ') + money(e.refunded) + '</small>' : '') + '</td><td><b>' + money(e.commission) + '</b> <small class="mute">(' + num(e.rate) + '%)</small></td><td>' + esc(day(e.at)) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="mute">' + T('এখনো কেউ কোর্স কেনেনি।', 'Nobody has bought a course yet.') + '</p>';
      var stu = d.students.length ? '<ul class="af-stu">' + d.students.map(function (x) { return '<li><b>' + esc(x.name) + '</b><small>' + esc(day(x.at)) + (x.bought ? ' · ' + T('কোর্স কিনেছে', 'bought a course') : '') + '</small></li>'; }).join('') + '</ul>'
        : '<p class="mute">' + T('আপনার লিংক দিয়ে এখনো কেউ অ্যাকাউন্ট খোলেনি।', 'Nobody has signed up through your link yet.') + '</p>';
      put((d.manager ? '<h1>' + T('অ্যাফিলিয়েট ড্যাশবোর্ড', 'Affiliate dashboard') + '</h1>' + tabs('partner') : '<h1>' + T('অ্যাফিলিয়েট পার্টনার ড্যাশবোর্ড', 'Affiliate partner dashboard') + '</h1>')
        + myMgrCard(d.myManager)
        + '<div class="af-kpis">' + kpi(T('লিংক খোলা হয়েছে', 'Link opened'), num(d.visits), T('বার', 'times')) + kpi(T('অ্যাকাউন্ট খুলেছে', 'Signed up'), num(d.students.length)) + kpi(T('কোর্স কিনেছে', 'Bought a course'), num(d.buyers))
        + kpi(T('মোট বিক্রি', 'Total sales'), money(d.sales)) + kpi(T('আপনার কমিশন', 'Your commission'), money(d.commission), num(d.rate) + '%') + '</div>'
        + '<div class="af-card af-share"><div><h2>' + T('আপনার লিংক ও কিউআর কোড', 'Your link and QR code') + '</h2><p class="mute">' + T('শিক্ষার্থী এই লিংক বা কিউআর দিয়ে ঢুকে লগইন করলে সে আপনার শিক্ষার্থী হিসেবে থেকে যাবে, পরে যখনই কোর্স কিনুক।', 'A student who opens this link or QR code and logs in stays your student, whenever they buy a course later.') + '</p>'
        + '<div class="af-link"><input readonly value="' + esc(link) + '" data-af-link><button type="button" class="btn btn-p btn-sm" data-af-copy>' + T('কপি করুন', 'Copy') + '</button></div>'
        + '<p>' + T('পার্টনার কোড: ', 'Partner code: ') + '<b class="af-code">' + esc(d.code) + '</b></p>'
        + '<p><button type="button" class="btn btn-o btn-sm" data-af-qrdl="' + esc(d.code) + '">' + T('কিউআর কোড ডাউনলোড করুন', 'Download QR code') + '</button></p></div>'
        + '<canvas data-af-qr width="10" height="10" aria-label="QR code"></canvas></div>'
        + '<div class="af-card af-banner"><div class="af-banner-t"><h2>' + T('আপনার প্রিন্টযোগ্য ব্যানার', 'Your printable banner') + '</h2><p class="mute">' + T('এই ব্যানারে আপনার নিজের কিউআর কোড ও নাম বসানো আছে। পিডিএফ ডাউনলোড করে প্রিন্ট করুন (৮ × ১০ ইঞ্চি, বড় করেও প্রিন্ট করা যায়) এবং দোকান, কোচিং বা নোটিশ বোর্ডে লাগান।', 'This banner carries your own QR code and name. Download the PDF and print it (8 × 10 inches; it can be printed larger too), then put it up in a shop, a coaching centre or on a notice board.') + '</p>'
        + '</div><div class="af-banner-p"><div data-af-bn aria-label="' + T('ব্যানারের প্রিভিউ', 'Banner preview') + '"><p class="mute">' + T('প্রিভিউ লোড হচ্ছে…', 'Loading the preview…') + '</p></div>'
        + '<p class="af-banner-b"><button type="button" class="btn btn-p" data-af-bndl>' + T('ব্যানার ডাউনলোড করুন (PDF)', 'Download banner (PDF)') + '</button></p><p class="af-note" data-af-bnmsg role="status"></p></div></div>'
        + wcard(d)
        + '<div class="af-card"><h2>' + T('বিক্রি ও কমিশন', 'Sales and commission') + '</h2>' + earn
        + '<p class="af-note">' + T('কমিশন হিসাব হয় শিক্ষার্থীর প্রথম পেমেন্টের উপর। রিফান্ড হলে কমিশন বাদ যায়।', 'Commission is counted on a student\'s first payment. A refund takes the commission back.') + '</p></div>'
        + '<div class="af-card"><h2>' + T('আপনার শিক্ষার্থী', 'Your students') + '</h2>' + stu + '</div><p class="af-note"><a href="#affiliate-terms">' + T('অ্যাফিলিয়েট পার্টনারের শর্তাবলি', 'Affiliate partner terms') + '</a></p>');
      drawQr(d.code);
      BN = { name: d.name, link: link, code: d.code };
      bnLib().then(function (ok) { var box = document.querySelector('[data-af-bn]'); if (!box) return; if (!ok) { box.innerHTML = '<p class="mute">' + T('প্রিভিউ দেখানো গেল না।', 'The preview could not be shown.') + '</p>'; return; } window.CHBANNER.preview(box, d.name, link).catch(function () { box.innerHTML = '<p class="mute">' + T('প্রিভিউ দেখানো গেল না।', 'The preview could not be shown.') + '</p>'; }); });
    });
  }

  /* ---------- affiliate managers (server/affiliate.js, "AFFILIATE MANAGERS") ----------
     A manager is a partner whom the admin promoted. Their page has two tabs: "Affiliate partner" (everything above, unchanged)
     and "Affiliate manager" (their manager link and code, their partners, their manager commission and what was paid to them). */
  var TAB = 'partner', MKEY = 'chaatro_mgr';
  var mlinkOf = function (code) { return location.origin + '/?m=' + encodeURIComponent(code) + '#become-affiliate'; };
  function tabs(on) {
    var b = function (k, l) { return '<button type="button" role="tab" class="af-tab' + (on === k ? ' on' : '') + '" aria-selected="' + (on === k) + '" data-af-tab="' + k + '">' + l + '</button>'; };
    return '<div class="af-ptabs" role="tablist">' + b('partner', T('অ্যাফিলিয়েট পার্টনার', 'Affiliate partner')) + b('manager', T('অ্যাফিলিয়েট ম্যানেজার', 'Affiliate manager')) + '</div>';
  }
  /* the partner's own manager: picture, name, e-mail, phone */
  function myMgrCard(m) {
    if (!m) return '';
    var pic = m.avatar ? '<img class="af-mgr-pic" src="' + esc(m.avatar) + '" alt="" referrerpolicy="no-referrer" width="64" height="64">' : '<span class="af-mgr-pic af-mgr-ini" aria-hidden="true">' + esc(String(m.name || '?').trim().charAt(0).toUpperCase()) + '</span>';
    return '<div class="af-card af-mgr" data-af-mymgr>' + pic + '<div><small>' + T('আপনার ম্যানেজার', 'Your manager') + '</small><b>' + esc(m.name) + '</b>'
      + '<span>' + (m.phone ? '<a href="tel:' + esc(m.phone) + '">' + esc(m.phone) + '</a>' : '') + (m.phone && m.email ? ' · ' : '') + (m.email ? '<a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a>' : '') + '</span>'
      + '<p class="af-note">' + T('কোনো প্রশ্ন বা সাহায্য লাগলে আপনার ম্যানেজারের সাথে যোগাযোগ করুন।', 'For any question or help, contact your manager.') + '</p></div></div>';
  }
  var PST = function (s) { return s === 'approved' ? '<span class="af-st ok">' + T('অনুমোদিত', 'Approved') + '</span>' : s === 'rejected' ? '<span class="af-st bad">' + T('বাতিল', 'Not accepted') + '</span>' : '<span class="af-st warn">' + T('যাচাই চলছে', 'Being checked') + '</span>'; };
  function mgrDash() {
    var head = '<h1>' + T('অ্যাফিলিয়েট ড্যাশবোর্ড', 'Affiliate dashboard') + '</h1>' + tabs('manager');
    put(head + '<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>');
    call('/api/me?affmgr=1').then(function (r) {
      if (!root() || TAB !== 'manager') return;
      if (!(r.status === 200 && r.j && r.j.ok)) { put(head + '<div class="af-card af-bad"><p>' + esc(r.j && r.j.code === 'NOT_MANAGER' ? T('এই অংশ শুধু অ্যাফিলিয়েট ম্যানেজারদের জন্য।', 'This part is for affiliate managers only.') : errText(r.j && r.j.code)) + '</p></div>'); return; }
      var d = r.j, t = d.totals, b = d.balance, link = mlinkOf(d.mcode);
      var kpi = function (l, v, s) { return '<div class="af-kpi"><small>' + l + '</small><b>' + v + '</b>' + (s ? '<span>' + s + '</span>' : '') + '</div>'; };
      var th = function (a) { return '<thead><tr>' + a.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead>'; };
      var det = function (p) {
        var e = p.earnings.length ? '<table class="ptbl">' + th([T('তারিখ', 'Date'), T('কোর্স', 'Course'), T('পরিশোধ', 'Paid'), T('পার্টনারের কমিশন', 'Partner\'s commission')]) + '<tbody>'
          + p.earnings.map(function (x) { return '<tr><td>' + esc(day(x.at)) + '</td><td>' + esc(x.product) + '</td><td>' + money(x.amount) + (x.refunded > 0 ? '<br><small class="err">' + T('রিফান্ড: ', 'Refunded: ') + money(x.refunded) + '</small>' : '') + '</td><td><b>' + money(x.commission) + '</b></td></tr>'; }).join('') + '</tbody></table>'
          : '<p class="mute">' + T('এখনো কোনো বিক্রি নেই।', 'No sales yet.') + '</p>';
        var w = p.payouts.length ? '<table class="ptbl">' + th([T('তারিখ', 'Date'), T('পরিমাণ', 'Amount'), T('অবস্থা', 'Status')]) + '<tbody>'
          + p.payouts.map(function (x) { return '<tr><td>' + esc(day(x.at)) + '</td><td><b>' + money(x.amount) + '</b></td><td>' + (x.status === 'paid' ? '<span class="af-st ok">' + T('পরিশোধিত', 'Paid') + '</span>' : x.status === 'rejected' ? '<span class="af-st bad">' + T('বাতিল', 'Rejected') + '</span>' : '<span class="af-st warn">' + T('অপেক্ষায়', 'Waiting') + '</span>') + '</td></tr>'; }).join('') + '</tbody></table>'
          : '<p class="mute">' + T('এখনো কোনো উত্তোলন নেই।', 'No withdrawals yet.') + '</p>';
        return '<div class="af-pdet"><h3>' + T('আয়ের ইতিহাস', 'Earnings history') + '</h3><div class="tbl-w">' + e + '</div><h3>' + T('উত্তোলনের ইতিহাস', 'Withdrawal history') + '</h3><div class="tbl-w">' + w + '</div></div>';
      };
      var rows = d.partners.length ? '<div class="tbl-w"><table class="ptbl af-ptbl">' + th([T('পার্টনার', 'Partner'), T('অবস্থা', 'Status'), T('শিক্ষার্থী', 'Students'), T('বিক্রি', 'Sales'), T('পার্টনারের আয়', 'Partner\'s earnings'), T('আপনার কমিশন', 'Your commission'), '']) + '<tbody>'
        + d.partners.map(function (p, i) { return '<tr data-af-prow><td><b>' + esc(p.name) + '</b><br><small class="mute">' + esc(p.area) + ' · ' + esc(day(p.created)) + '</small>'
          + '<br><a href="tel:' + esc(p.phone) + '">' + esc(p.phone) + '</a><br><small><a href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a></small></td><td>' + PST(p.status) + '</td>'
          + '<td>' + num(p.students) + '<br><small class="mute">' + num(p.buyers) + ' ' + T('জন কিনেছে', 'bought') + '</small></td><td>' + money(p.sales) + '</td><td>' + money(p.commission) + '</td><td><b>' + money(p.mine) + '</b></td>'
          + '<td><button type="button" class="btn btn-o btn-sm" data-af-pdet="' + i + '" aria-expanded="false">' + T('বিস্তারিত', 'Details') + '</button></td></tr>'
          + '<tr class="af-pdrow" data-af-pd="' + i + '" hidden><td colspan="7">' + det(p) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="mute">' + T('আপনার লিংক বা কোড দিয়ে এখনো কেউ পার্টনার হওয়ার আবেদন করেনি।', 'Nobody has applied to be a partner through your link or code yet.') + '</p>';
      var earn = d.earnings.length ? '<div class="tbl-w"><table class="ptbl">' + th([T('তারিখ', 'Date'), T('পার্টনার', 'Partner'), T('কোর্স', 'Course'), T('পরিশোধ', 'Paid'), T('আপনার কমিশন', 'Your commission')]) + '<tbody>'
        + d.earnings.map(function (e) { return '<tr><td>' + esc(day(e.at)) + '</td><td><b>' + esc(e.partner) + '</b></td><td>' + esc(e.product) + '</td><td>' + money(e.amount) + (e.refunded > 0 ? '<br><small class="err">' + T('রিফান্ড: ', 'Refunded: ') + money(e.refunded) + '</small>' : '') + '</td><td><b>' + money(e.commission) + '</b> <small class="mute">(' + num(e.rate) + '%)</small></td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="mute">' + T('এখনো কোনো ম্যানেজার কমিশন হয়নি।', 'No manager commission yet.') + '</p>';
      var paid = d.payouts.length ? '<div class="tbl-w"><table class="ptbl" data-af-mpaid>' + th([T('তারিখ', 'Date'), T('পরিমাণ', 'Amount'), T('যেখানে পাঠানো হয়েছে', 'Sent to'), T('রেফারেন্স', 'Reference')]) + '<tbody>'
        + d.payouts.map(function (p) { return '<tr><td>' + esc(day(p.at)) + '</td><td><b>' + money(p.amount) + '</b></td><td>' + esc((PAYN[p.payMethod] || p.payMethod || '') + ' · ' + (p.payNumber || '')) + '</td><td>' + esc(p.ref) + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<p class="mute">' + T('এখনো কোনো পেমেন্ট করা হয়নি।', 'No payment has been made yet.') + '</p>';
      put(head
        + '<div class="af-kpis">' + kpi(T('আপনার পার্টনার', 'Your partners'), num(t.partners), num(t.approved) + ' ' + T('অনুমোদিত', 'approved') + ' · ' + num(t.pending) + ' ' + T('অপেক্ষায়', 'waiting')) + kpi(T('সক্রিয় পার্টনার', 'Active partners'), num(t.active), T('অন্তত একটি বিক্রি', 'at least one sale'))
        + kpi(T('পার্টনারদের শিক্ষার্থী', 'Partners\' students'), num(t.students), num(t.buyers) + ' ' + T('জন কিনেছে', 'bought')) + kpi(T('পার্টনারদের বিক্রি', 'Partners\' sales'), money(t.sales))
        + kpi(T('আপনার ম্যানেজার কমিশন', 'Your manager commission'), money(b.earned), num(d.mrate) + '%') + kpi(T('পেয়েছেন', 'Paid to you'), money(b.paid)) + kpi(T('পাওনা', 'Still due'), money(b.available)) + '</div>'
        + '<div class="af-card af-share"><div><h2>' + T('আপনার ম্যানেজার লিংক ও কোড', 'Your manager link and code') + '</h2><p class="mute">' + T('এই লিংক বা কিউআর দিয়ে কেউ পার্টনার হওয়ার আবেদন করলে, অথবা আবেদনে আপনার কোড লিখলে, তিনি নিজে থেকেই আপনার পার্টনার হয়ে যাবেন।', 'Anyone who applies to be a partner through this link or QR code, or types your code in the application, becomes your partner automatically.') + '</p>'
        + '<div class="af-link"><input readonly value="' + esc(link) + '" data-af-mlink><button type="button" class="btn btn-p btn-sm" data-af-copy>' + T('কপি করুন', 'Copy') + '</button></div>'
        + '<p>' + T('ম্যানেজার কোড: ', 'Manager code: ') + '<b class="af-code" data-af-mcode>' + esc(d.mcode) + '</b></p>'
        + '<p><button type="button" class="btn btn-o btn-sm" data-af-mqrdl="' + esc(d.mcode) + '">' + T('কিউআর কোড ডাউনলোড করুন', 'Download QR code') + '</button></p></div>'
        + '<canvas data-af-mqr width="10" height="10" aria-label="QR code"></canvas></div>'
        + '<div class="af-card"><h2>' + T('আপনার পার্টনাররা', 'Your partners') + '</h2>' + rows
        + '<p class="af-note">' + T('পার্টনার অনুমোদন করে ছাত্র.com। শিক্ষার্থীদের নাম বা যোগাযোগের তথ্য এখানে দেখানো হয় না।', 'Chaatro.com approves each partner. Students\' names and contact details are not shown here.') + '</p></div>'
        + '<div class="af-card"><h2>' + T('আপনার ম্যানেজার কমিশন', 'Your manager commission') + '</h2>' + earn
        + '<p class="af-note">' + T('আপনার পার্টনারের শিক্ষার্থীর প্রথম পেমেন্টের উপর কমিশন হিসাব হয়। রিফান্ড হলে কমিশন বাদ যায়।', 'Commission is counted on the first payment of your partners\' students. A refund takes the commission back.') + '</p></div>'
        + '<div class="af-card"><h2>' + T('আপনাকে করা পেমেন্ট', 'Payments made to you') + '</h2><p class="mute">' + T('টাকা যাবে: ', 'Paid to: ') + '<b>' + esc(PAYN[d.payMethod] || d.payMethod || '') + ' · ' + esc(d.payNumber || '') + '</b></p>' + paid + '</div>');
      drawQrText(document.querySelector('canvas[data-af-mqr]'), link);
    });
  }
  document.addEventListener('click', function (e) {
    var tb = e.target.closest && e.target.closest('[data-af-tab]');
    if (tb) { var k = tb.getAttribute('data-af-tab'); if (k !== TAB) { TAB = k; dash(); window.scrollTo(0, 0); } return; }
    var pd = e.target.closest && e.target.closest('[data-af-pdet]');
    if (pd) { var row = document.querySelector('[data-af-pd="' + pd.getAttribute('data-af-pdet') + '"]'); if (row) { row.hidden = !row.hidden; pd.setAttribute('aria-expanded', String(!row.hidden)); pd.textContent = row.hidden ? T('বিস্তারিত', 'Details') : T('বন্ধ করুন', 'Close'); } return; }
    var mq = e.target.closest && e.target.closest('[data-af-mqrdl]');
    if (mq) { var mcv = document.querySelector('canvas[data-af-mqr][data-ready]'); if (mcv) savePng(mcv, 'chaatro-manager-' + mq.getAttribute('data-af-mqrdl') + '.png'); return; }
    var c = e.target.closest && e.target.closest('[data-af-copy]');
    if (c) { var inp = c.parentNode.querySelector('input'); if (!inp) return; var done = function () { c.textContent = T('কপি হয়েছে ✓', 'Copied ✓'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, function () { inp.select(); }); else { inp.select(); try { document.execCommand('copy'); done(); } catch (er) { /* the link is selected: the person can copy it by hand */ } }
      return; }
    var bd = e.target.closest && e.target.closest('[data-af-bndl]');
    if (bd) { if (!BN) return; var ms = document.querySelector('[data-af-bnmsg]'), lb = bd.textContent; bd.disabled = true; bd.textContent = T('তৈরি হচ্ছে…', 'Preparing…'); if (ms) ms.textContent = '';
      bnLib().then(function (ok) { if (!ok) throw new Error('lib'); return window.CHBANNER.pdf(BN.name, BN.link, 'chaatro-affiliate-banner-' + BN.code + '.pdf'); })
        .then(function (how) { if (ms) ms.textContent = how === 'print' ? T('প্রিন্ট উইন্ডো খুলেছে। সেখানে “Save as PDF” বেছে নিন।', 'The print window is open. Choose “Save as PDF” there.') : T('ডাউনলোড হয়েছে ✓', 'Downloaded ✓'); })
        .catch(function () { if (ms) ms.textContent = T('ব্যানার তৈরি করা গেল না। আবার চেষ্টা করুন।', 'The banner could not be made. Please try again.'); })
        .then(function () { bd.disabled = false; bd.textContent = lb; });
      return; }
    var w = e.target.closest && e.target.closest('[data-af-wd]');
    if (w) { var er = document.querySelector('[data-af-werr]'), am = document.querySelector('[data-af-amt]'); if (er) er.textContent = ''; w.disabled = true;
      call('/api/me', { op: 'affpayout', amount: am ? am.value : '' }).then(function (r) { w.disabled = false;
        if (r.status === 200 && r.j && r.j.ok) { dash(); return; }
        if (er) er.textContent = WERR(r.j && r.j.code); });
      return; }
    var q = e.target.closest && e.target.closest('[data-af-qrdl]');
    if (q) { var cv = document.querySelector('canvas[data-af-qr][data-ready]'); if (!cv) return; savePng(cv, 'chaatro-affiliate-' + q.getAttribute('data-af-qrdl') + '.png'); }
  });

  function mount(kind) {
    if (!root()) return;
    if (kind === 'terms') { termsPage(); return; }
    if (!who()) { if (A && A.settled) { if (kind === 'dash') { location.replace('#become-affiliate'); return; } needLogin(); } else put('<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>'); return; }
    put('<p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p>');
    call('/api/me?aff=1' + (mgrCode() ? '&m=' + encodeURIComponent(mgrCode()) : '')).then(function (r) {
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
    var data = { name: v.name.value.trim(), phone: v.phone.value.trim(), area: v.area.value.trim(), payMethod: v.payMethod.value, payNumber: v.payNumber.value.trim(), nid: v.nid.value.trim(), mcode: v.mcode ? v.mcode.value.trim().toUpperCase() : '', agree: true, website: v.website.value };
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

  /* ---------- a visitor who came through a partner's link (/?a=CODE) or QR code ----------
     The code is kept in this browser; the visit is counted once per browser and code; when the person logs in as a student the
     server is told once, and from then on the account itself remembers the partner (server/affiliate.js tag()). */
  var KEY = 'chaatro_aff', SEEN = 'chaatro_aff_seen', SENT = 'chaatro_aff_sent';
  var get = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode: the link still works for this page view */ } };
  var MEM = '', MMEM = '';
  function mgrCode() { var c = (MMEM || get(MKEY) || '').toUpperCase(); return /^MG[A-HJ-NP-Z2-9]{6}$/.test(c) ? c : ''; }
  (function capture() {
    var m = /[?&]a=([A-Za-z0-9]{7})(?:&|$)/.exec(location.search || ''); if (!m) return;
    var code = m[1].toUpperCase(); MEM = code;
    if (!get(KEY)) set(KEY, code);   /* the first partner whose link was opened keeps the visitor */
    if (get(SEEN).split(',').indexOf(code) < 0) {
      set(SEEN, (get(SEEN) ? get(SEEN) + ',' : '') + code);
      try { fetch('/api/forms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'affvisit', data: { code: code } }), keepalive: true }).catch(function () {}); } catch (e) { /* ignore */ }
    }
  })();
  /* a visitor who came through an affiliate MANAGER's link (/?m=MGXXXXXX#become-affiliate): the code is kept in this browser and
     put in the "Manager code" box of the partner application. The newest manager link wins until the application is sent. */
  (function captureMgr() {
    var m = /[?&]m=(MG[A-Za-z0-9]{6})(?:&|$)/i.exec(location.search || ''); if (!m) return;
    MMEM = m[1].toUpperCase(); set(MKEY, MMEM);
    if (!location.hash || location.hash === '#' || location.hash === '#home') { try { location.hash = '#become-affiliate'; } catch (e) { /* ignore */ } }
  })();
  var BUSY = '', MEMSENT = '';
  function tagNow() {
    var code = get(KEY) || MEM; if (!code || !A || !who() || !A.roleLoaded || A.role !== 'student') return;
    var uid = who().id; if (get(SENT) === uid + ':' + code || MEMSENT === uid + ':' + code || BUSY === uid) return;
    BUSY = uid; MEMSENT = uid + ':' + code;
    call('/api/me', { op: 'afftag', code: code }).then(function (r) { BUSY = ''; if (r.status === 200 && r.j && r.j.ok) set(SENT, uid + ':' + code); else MEMSENT = ''; });
  }
  window.addEventListener('chauth', tagNow); setTimeout(tagNow, 1500);

  /* linkOf, the two loaders and the QR drawing are shared with the admin's Affiliate partners page (js/portal-affiliate.js) */
  window.CHAFF = { mount: mount, code: function () { return get(KEY) || MEM; }, linkOf: linkOf, mlinkOf: mlinkOf, drawQrText: drawQrText, qrLib: qrLib, bnLib: bnLib, drawQr: drawQrOn, savePng: savePng };
})();
