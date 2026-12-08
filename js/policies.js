/* Website policies (bilingual) + the public FAQ. Rendered by js/app.js (viewPolicy, viewFaq) and linked in the footer.
   Each policy: { title, intro, aud, points[] } with {bn,en}. POLICY_ORDER controls the order everywhere.
   EPS_POLICIES is the small set shown under the EPS banner in the footer. This is plain content, not instructions. */
(function () {
  'use strict';
  const P = (bn, en) => ({ bn: bn, en: en });

  window.POLICIES = {
    terms: {
      title: P('শর্তাবলি', 'Terms & Conditions'),
      aud: 'both',
      intro: P('Chaatro (ছাত্র.com) একটি অনলাইন লার্নিং প্ল্যাটফর্ম যেখানে মেন্টর ও শিক্ষার্থীরা ১-টু-১ ও গ্রুপ ক্লাসে যুক্ত হন। এই সাইট ব্যবহার করলে আপনি নিচের শর্তগুলো মেনে নিচ্ছেন।', 'Chaatro (ছাত্র.com) is an online learning platform connecting mentors and students in 1-to-1 and group classes. By using this site you agree to the terms below.'),
      points: [
        P('সাইট ব্যবহার করতে আপনাকে সঠিক তথ্য দিয়ে একটি অ্যাকাউন্ট খুলতে হবে এবং অ্যাকাউন্টের নিরাপত্তা নিজে বজায় রাখতে হবে।', 'To use the site you must create an account with accurate information and keep your account secure.'),
        P('Chaatro প্ল্যাটফর্ম, সময়সূচি ও পেমেন্টের ব্যবস্থা দেয়; পাঠদান মেন্টরদের দায়িত্ব। মেন্টররা স্বতন্ত্র প্রমেন্টর।', 'Chaatro provides the platform, scheduling and payment facilitation; teaching is the responsibility of the mentors, who act as independent instructors.'),
        P('কোর্সের দাম, সময়সূচি ও অন্যান্য তথ্য সময়ে পরিবর্তন হতে পারে, তবে তা আপনার ইতিমধ্যে পরিশোধ করা কোর্সে প্রভাব ফেলে না।', 'Prices, schedules and other details may change over time, but a change never affects a course you have already paid for.'),
        P('সাইটের অপব্যবহার, বেআইনি কাজ, বা অন্য ব্যবহারকারীর ক্ষতির চেষ্টা নিষিদ্ধ এবং অ্যাকাউন্ট বাতিলের কারণ হতে পারে।', 'Misuse of the site, unlawful activity, or attempts to harm other users are prohibited and may lead to account termination.'),
        P('এই শর্তাবলির সাথে নিচের সব আলাদা পলিসি (পেমেন্ট, রিফান্ড, গোপনীয়তা ইত্যাদি) যুক্ত এবং সেগুলোও প্রযোজ্য।', 'These terms incorporate all the separate policies below (payment, refund, privacy, and so on), which also apply.'),
        P('Chaatro যেকোনো সময় এই শর্তাবলি হালনাগাদ করতে পারে; বড় পরিবর্তন সাইটে জানানো হবে।', 'Chaatro may update these terms at any time; significant changes will be announced on the site.'),
      ],
    },
    payment: {
      title: P('পেমেন্ট নীতি', 'Payment Policy'),
      aud: 'student',
      intro: P('সব অনলাইন পেমেন্ট আমাদের পেমেন্ট গেটওয়ে (EPS)-এর মাধ্যমে নিরাপদে প্রক্রিয়া করা হয়।', 'All online payments are processed securely through our payment gateway (EPS).'),
      points: [
        P('Chaatro আপনার কার্ড, মোবাইল-ওয়ালেট বা ব্যাংকের গোপন তথ্য দেখে না বা সংরক্ষণ করে না।', 'Chaatro never sees or stores your card, mobile-wallet, or banking credentials.'),
        P('দাম বাংলাদেশি টাকায় (BDT) দেখানো হয় এবং অন্যথা উল্লেখ না থাকলে প্রযোজ্য চার্জসহ ধরা হয়।', 'Prices are shown in Bangladeshi Taka (BDT) and, unless stated otherwise, include applicable charges.'),
        P('কোর্স একবারে পুরো, অথবা মেন্টর সুবিধা দিলে মাসিক কিস্তিতে পরিশোধ করা যায়।', 'Courses may be paid in full, or in monthly instalments where the mentor offers that option.'),
        P('কিস্তি/সাবস্ক্রিপশন কোর্সে প্রতি মাস নির্ধারিত তারিখের মধ্যে দিতে হবে; বকেয়া থাকলে পরিশোধ না করা পর্যন্ত পরের ক্লাস বন্ধ থাকবে।', 'For instalment/subscription courses, each month must be paid by its due date; an unpaid subscription blocks the next class until it is cleared.'),
        P('এক অ্যাকাউন্টে একই কোর্স দুবার কেনা যায় না; চালু কোর্সের মাসিক কিস্তি ডুপ্লিকেট ক্রয় নয়।', 'The same course cannot be purchased twice on one account; monthly instalments of an active course are not duplicate purchases.'),
        P('গেটওয়ে সফল রিপোর্ট করার পরই পেমেন্ট নিশ্চিত হয়। টাকা কাটলেও অর্ডার নিশ্চিত না হলে তা স্বয়ংক্রিয়ভাবে ফেরত/নিষ্পত্তি হয়; ৩ কর্মদিবসে সমাধান না হলে লেনদেনের তথ্যসহ সাপোর্টে জানান।', 'A payment is confirmed only after the gateway reports success. If money is deducted but the order does not confirm, it is auto-refunded/settled; if unresolved within 3 working days, contact Support with your transaction details.'),
        P('কুপন ও ছাড় শুধু যোগ্য অর্ডারে প্রযোজ্য এবং এর ব্যবহার-সীমা বা মেয়াদ থাকতে পারে।', 'Coupons and discounts apply only to eligible orders and may have usage limits or expiry dates.'),
      ],
    },
    refund: {
      title: P('রিফান্ড ও বাতিলকরণ নীতি', 'Refund & Cancellation Policy'),
      aud: 'student',
      intro: P('এনরোলমেন্ট সম্পন্ন হয়ে ক্লাস শুরু হলে কোর্স ফি সাধারণত ফেরতযোগ্য নয়, কারণ আপনার জন্য একটি আসন ও মেন্টরের সময় সংরক্ষিত হয়।', 'Course fees are generally non-refundable once enrollment is complete and classes have begun, because a seat and a mentor’s time are reserved for you.'),
      points: [
        P('পুরো রিফান্ড পাবেন যখন: (ক) টাকা কাটা হয়েছে কিন্তু এনরোলমেন্ট হয়নি, (খ) একই অর্ডারে একাধিকবার টাকা কাটা হয়েছে, অথবা (গ) প্রথম ক্লাসের আগেই Chaatro বা মেন্টর কোর্সটি বাতিল করেছে।', 'A full refund is given when: (a) money was deducted but enrollment did not complete; (b) you were charged more than once for the same order; or (c) the course is cancelled by Chaatro or the mentor before the first class.'),
        P('মেন্টর বারবার নির্ধারিত ক্লাস না নিলে, কোর্স পেজের চেয়ে ভিন্ন বিষয় পড়ালে, মিথ্যা তথ্য দিলে, বা সেবার মান প্রতিশ্রুত মানের চেয়ে অনেক কম ও যাচাইযোগ্য হলে আপনি রিফান্ড বা ক্লাস-ক্রেডিট দাবি করতে পারবেন।', 'You may claim a refund or class credit if the mentor repeatedly fails to hold classes, teaches materially different content, provided false information, or the service quality is seriously and verifiably below what was promised.'),
        P('মাসিক/সাবস্ক্রিপশন কোর্সে যেকোনো সময় পরের মাসগুলো বন্ধ করা যায়। শুরু হয়ে যাওয়া চলতি মাস ফেরতযোগ্য নয়; শুরু না-হওয়া মাসের টাকা কাটা হয় না।', 'For monthly/subscription courses you may stop future months at any time. The current, already-started month is non-refundable; months that have not started are never charged.'),
        P('রিফান্ড হবে না: ক্লাস শুরুর পর মত বদলালে, নিজের অনুপস্থিতির জন্য, নিজের দিকের দুর্বল ইন্টারনেটের জন্য, বা কোর্সের বড় অংশ সম্পন্ন করলে।', 'Refunds are not given for: change of mind after classes begin, your own absence, weak internet on your side, or completing a large portion of the course.'),
        P('রিফান্ড অনুমোদিত হলে তা সাধারণত আংশিক/আনুপাতিক — কতগুলো ক্লাস দেওয়া হয়েছে তার ভিত্তিতে, যদি না পুরো দায় Chaatro বা মেন্টরের হয়।', 'An approved refund is usually partial/pro-rated based on how many classes were delivered, unless the fault is entirely Chaatro’s or the mentor’s.'),
        P('অনুমোদিত রিফান্ড ৭–১০ কর্মদিবসের মধ্যে মূল পেমেন্ট মাধ্যমে ফেরত যায়; প্রযোজ্য ক্ষেত্রে অ-ফেরতযোগ্য গেটওয়ে চার্জ কাটা যেতে পারে।', 'Approved refunds are returned to the original payment method within 7–10 working days; non-refundable gateway charges may be deducted where applicable.'),
        P('সব রিফান্ড/ক্রেডিট দাবি সমস্যার ৭ দিনের মধ্যে প্রমাণসহ সাপোর্টে জানাতে হবে। প্রতিটি দাবি আলাদাভাবে যাচাই করা হয় এবং Chaatro-র সিদ্ধান্তই চূড়ান্ত।', 'All refund/credit claims must be raised through Support within 7 days with evidence. Each claim is reviewed individually and Chaatro’s decision is final.'),
      ],
    },
    claims: {
      title: P('অভিযোগ ও দাবি নিষ্পত্তি নীতি', 'Dispute & Complaint (Claims) Policy'),
      aud: 'student',
      intro: P('মেন্টর ঠিকমতো না পড়ালে, ক্লাস মিস করলে, ভিন্ন বিষয় পড়ালে বা ভুল তথ্য দিলে আপনি অভিযোগ জানাতে পারবেন।', 'If a mentor does not teach properly, misses classes, teaches different content, or gave wrong information, you can raise a complaint.'),
      points: [
        P('পূর্ণ বিবরণসহ (কোর্স, তারিখ, কী ঘটেছে) সাপোর্টে অভিযোগ জানান এবং সম্ভব হলে প্রমাণ (স্ক্রিনশট, মিস হওয়া ক্লাসের তারিখ) যুক্ত করুন।', 'Raise a complaint through Support with full details (course, dates, what happened) and attach evidence (screenshots, dates of missed classes) where possible.'),
        P('Chaatro অভিযোগ যাচাই করে এবং সিদ্ধান্তের আগে মেন্টরের বক্তব্য জানতে যোগাযোগ করতে পারে।', 'Chaatro reviews the complaint and may contact the mentor for their side before deciding.'),
        P('অবস্থা বুঝে ফলাফল হতে পারে মেকআপ ক্লাস, আংশিক/পূর্ণ ক্লাস-ক্রেডিট, অথবা রিফান্ড (রিফান্ড নীতি অনুযায়ী)।', 'Depending on the case, the outcome may be a make-up class, partial or full class credit, or a refund (per the Refund Policy).'),
        P('অভিযোগ দ্রুত — সমস্যার ৭ দিনের মধ্যে — জানানো উচিত, কারণ পুরোনো সমস্যা যাচাই করা কঠিন।', 'Complaints should be raised promptly — ideally within 7 days — as older issues are harder to verify.'),
        P('অভিযোগ যাচাধীন থাকাকালে সংশ্লিষ্ট মেন্টরের পেআউট সাময়িকভাবে আটকে রাখা হতে পারে।', 'While a complaint is under review, the related mentor’s payouts may be held temporarily.'),
        P('ফলাফল সাপোর্টের মাধ্যমে জানানো হয়; দাবির ব্যাপারে Chaatro-র সিদ্ধান্তই চূড়ান্ত। পেমেন্ট-গেটওয়ে সংক্রান্ত বিরোধ গেটওয়ের নিজস্ব নিয়মও অনুসরণ করে।', 'Outcomes are communicated through Support; Chaatro’s decision on a claim is final. Payment-gateway disputes also follow the gateway’s own rules.'),
      ],
    },
    service: {
      title: P('মেন্টর সেবা ও মান নীতি', 'Mentor Service & Quality Policy'),
      aud: 'teacher',
      intro: P('মেন্টরদের নির্ধারিত সময়ে, বিজ্ঞাপিত মানে ক্লাস নিতে হবে। এটি শিক্ষার্থীদের আস্থা রক্ষার জন্য।', 'Mentors must hold classes on time and at the advertised quality, to protect students’ trust.'),
      points: [
        P('প্রতিটি ক্লাস নির্ধারিত দিন ও সময়ে নিতে হবে, কোর্স পেজে বর্ণিত বিষয় অনুযায়ী পড়াতে হবে এবং সময়মতো শুরু ও শেষ করতে হবে।', 'Hold every class at the scheduled day and time, teach the content described on the course page, and start/end on time.'),
        P('কোর্সের সব তথ্য — শিরোনাম, সিলেবাস, ফরম্যাট, ক্লাসসংখ্যা, ফি ও যোগ্যতা — সত্য ও সঠিক হতে হবে।', 'All course information — title, syllabus, format, number of classes, fees and qualifications — must be true and accurate.'),
        P('কোনো ক্লাস বাতিল করতে হলে মেকআপ ক্লাসের ব্যবস্থা করুন ও নোটিশের মাধ্যমে স্টুডেন্টদের আগে জানান।', 'If you must cancel a class, arrange a make-up and inform students in advance through notices.'),
        P('ক্লাসের জয়েন লিংক ও ম্যাটেরিয়াল শুধু এনরোল করা স্টুডেন্টদের জন্য; স্টুডেন্টের যোগাযোগের তথ্য প্ল্যাটফর্মের বাইরে শেয়ার করবেন না।', 'Class join links and materials are for enrolled students only; do not share student contact details off-platform.'),
        P('সফল এনরোলমেন্টের পর পেআউট নির্ধারিত সময়সূচিতে হয়; অমীমাংসিত অভিযোগ, রিফান্ড বা নীতি লঙ্ঘনের সাথে যুক্ত পেআউট আটকে রাখা হতে পারে।', 'Payouts follow the payout schedule after successful enrollments; payouts tied to open complaints, refunds, or policy violations may be withheld.'),
        P('বারবার অনুপস্থিতি, ধারাবাহিক নিম্নমান বা মিথ্যা তথ্যের জন্য সতর্কতা, পেআউট আটকানো/ফেরত, মেন্টরের খরচে স্টুডেন্টকে রিফান্ড, বা প্ল্যাটফর্ম থেকে অপসারণ হতে পারে।', 'Repeated no-shows, consistently poor quality, or false information may lead to warnings, withheld/reversed payouts, student refunds charged to the mentor, or removal from the platform.'),
      ],
    },
    schedule: {
      title: P('ক্লাস সময়সূচি, রিশিডিউল ও উপস্থিতি', 'Class Schedule, Rescheduling & Attendance'),
      aud: 'both',
      intro: P('ক্লাসের দিন ও সময় কোর্সে নির্ধারিত হয় এবং প্রত্যেকের ক্যালেন্ডারে দেখায়।', 'Class days and times are set on the course and shown in each user’s calendar.'),
      points: [
        P('জয়েন লিংক ক্লাসের সময়ে এবং শুধু এনরোল করা স্টুডেন্টদের কাছে আসে।', 'The join link appears at class time and only to enrolled students.'),
        P('ঘোষিত ছুটির দিনে কোনো ক্লাস রাখা হয় না; ছুটি ক্যালেন্ডারে দেখানো হয়।', 'No class is scheduled on a declared holiday; holidays are shown on the calendar.'),
        P('একজন মেন্টর একই সময়ে দুটি ক্লাস রাখতে পারেন না, এবং একজন স্টুডেন্ট সময়ে সংঘর্ষ হয় এমন দুটি কোর্সে এনরোল হতে পারেন না।', 'A mentor cannot hold two classes at the same time, and a student cannot enroll in two courses whose classes clash.'),
        P('ক্লাস রিশিডিউল/বাতিল হলে স্টুডেন্টদের পরিবর্তন দেখানো হয়; মেন্টরের যুক্তিসঙ্গত আগাম নোটিশ ও সম্ভব হলে মেকআপ ক্লাসের ব্যবস্থা করা উচিত।', 'If a class is rescheduled/cancelled, students are shown the change; mentors should give reasonable notice and arrange a make-up where possible.'),
        P('প্রতিটি ক্লাসের পর একটি সংক্ষিপ্ত রিভিউ দিতে হবে, তারপর পরের ক্লাস খোলে।', 'After each class a short review is required before the next class unlocks.'),
        P('ছুটি, জরুরি অবস্থা বা কারিগরি কারণে Chaatro সময়সূচি সমন্বয় করতে পারে এবং সংশ্লিষ্টদের জানাবে।', 'Chaatro may adjust schedules for holidays, emergencies, or technical reasons, and will notify affected users.'),
      ],
    },
    info: {
      title: P('সঠিক তথ্য ও মিথ্যা তথ্য নীতি', 'Accurate Information & False Information Policy'),
      aud: 'both',
      intro: P('স্টুডেন্ট ও মেন্টরকে সত্য ও সঠিক তথ্য দিতে হবে।', 'Students and mentors must provide true and accurate information.'),
      points: [
        P('নাম, ফোন, ইমেইল, এবং মেন্টরের ক্ষেত্রে যোগ্যতা ও কোর্সের তথ্য সঠিক ও হালনাগাদ রাখতে হবে।', 'Keep your name, phone, email — and for mentors, qualifications and course details — accurate and up to date.'),
        P('আপনার অ্যাকাউন্ট থেকে করা বার্তা ও বুকিংয়ের দায় আপনার।', 'You are responsible for messages and bookings made from your account.'),
        P('মিথ্যা বা বিভ্রান্তিকর তথ্য দিলে অ্যাকাউন্ট স্থগিত বা স্থায়ীভাবে বাতিল হতে পারে।', 'Providing false or misleading information may lead to suspension or permanent removal of the account.'),
        P('যে মেন্টর কোর্স বা যোগ্যতা সম্পর্কে মিথ্যা তথ্য দেন, তাঁর পেআউট আটকে রাখা ও মেন্টরের খরচে স্টুডেন্টকে রিফান্ড দেওয়া হতে পারে।', 'A mentor who gives false course or qualification information may have payouts withheld and students refunded at the mentor’s cost.'),
        P('মিথ্যা তথ্য দিয়ে নিবন্ধন বা দাবি করা স্টুডেন্ট এই শর্ত ভাঙলে রিফান্ড ছাড়াই অ্যাক্সেস হারাতে পারেন।', 'A student who signs up or makes claims with false information may lose access without refund where it breaches these terms.'),
        P('অন্যের ছদ্মবেশ ধারণ বা অফার/রেফারেলের অপব্যবহারে একাধিক অ্যাকাউন্ট তৈরি নিষিদ্ধ; প্রয়োজনে Chaatro যুক্তিসঙ্গত যাচাই চাইতে পারে।', 'Impersonation or creating accounts to abuse offers/referrals is prohibited; Chaatro may request reasonable verification.'),
      ],
    },
    content: {
      title: P('কনটেন্ট, ক্লাস লিংক ও রেকর্ডিং নীতি', 'Content, Class Link & Recording Policy'),
      aud: 'both',
      intro: P('ক্লাসের লিংক, ম্যাটেরিয়াল ও রেকর্ডিং শুধু এনরোল করা স্টুডেন্টদের জন্য।', 'Class links, materials and recordings are for enrolled students only.'),
      points: [
        P('জয়েন লিংক, ম্যাটেরিয়াল, নোট ও রেকর্ডিং অন্য কারও সাথে শেয়ার করা যাবে না।', 'Join links, materials, notes and recordings must not be shared with anyone else.'),
        P('মেন্টরের লিখিত অনুমতি ছাড়া ক্লাস বা ম্যাটেরিয়াল রেকর্ড, স্ক্রিন-ক্যাপচার, পুনঃবিক্রি বা পুনর্বিতরণ করা যাবে না।', 'Without the mentor’s written permission, classes/materials may not be recorded, screen-captured, re-sold or redistributed.'),
        P('কোর্স কনটেন্টের মেধাস্বত্ব মেন্টর ও/অথবা Chaatro-র, এবং তা শুধু আপনার ব্যক্তিগত শেখার জন্য ব্যবহারের অনুমতি দেওয়া হয়।', 'Course content is the intellectual property of the mentor and/or Chaatro and is licensed to you for personal learning only.'),
        P('লাইভ ক্লাস সাধারণত রেকর্ড করা হয় না; শেয়ার করা যেকোনো রেকর্ডিং মেন্টরের বিবেচনায় ও ব্যক্তিগত অধ্যয়নের জন্য।', 'Live classes are generally not recorded; any shared recording is at the mentor’s discretion and for personal study.'),
        P('এনরোল নয় এমন কারও সাথে শেয়ার বা প্রকাশ্যে পুনর্বিতরণ করলে রিফান্ড ছাড়াই অপসারণ ও আরও ব্যবস্থা নেওয়া হতে পারে।', 'Sharing with non-enrolled people or public redistribution may lead to removal without refund and further action.'),
        P('প্ল্যাটফর্মে বেআইনি, স্বত্ব-লঙ্ঘনকারী বা ক্ষতিকর কনটেন্ট আপলোড করা যাবে না।', 'Do not upload unlawful, infringing, or harmful content to the platform.'),
      ],
    },
    conduct: {
      title: P('আচরণবিধি', 'Code of Conduct'),
      aud: 'both',
      intro: P('ক্লাস, চ্যাট, মেসেজ ও রিভিউতে সবাইকে সম্মানজনক আচরণ করতে হবে।', 'Everyone must behave respectfully in classes, chats, messages and reviews.'),
      points: [
        P('হয়রানি, গালিগালাজ, বিদ্বেষমূলক কথা, হুমকি বা বিশৃঙ্খলা অনুমোদিত নয়।', 'Harassment, abuse, hate speech, threats, or disruptive behavior is not allowed.'),
        P('মেন্টরকে সব স্টুডেন্টের সাথে ন্যায্য ও বৈষম্যহীন আচরণ করতে হবে; স্টুডেন্ট ক্লাস বা অন্য শিক্ষার্থীদের ব্যাহত করতে পারবে না।', 'Mentors must treat all students fairly and without discrimination; students must not disrupt classes or other learners.'),
        P('রিভিউ সৎ ও প্রাসঙ্গিক হতে হবে; ভুয়া, আপত্তিকর বা প্রতিশোধমূলক রিভিউ অনুমোদিত নয়।', 'Reviews must be honest and relevant; fake, abusive, or retaliatory reviews are not allowed.'),
        P('স্প্যাম, বাইরের সেবার বিজ্ঞাপন, বা ফি/সুরক্ষা এড়াতে প্ল্যাটফর্মের বাইরে পেমেন্ট নেওয়ার চেষ্টা নিষিদ্ধ।', 'No spam, advertising of outside services, or attempts to take payments off-platform to avoid fees or protections.'),
        P('বিরোধ হলে সাপোর্ট যেন সাহায্য করতে পারে, তাই সম্ভব হলে যোগাযোগ প্ল্যাটফর্মের টুলের মধ্যে রাখুন।', 'Keep communication within the platform’s tools where possible, so support can help if there is a dispute.'),
        P('লঙ্ঘনে সতর্কতা, স্থগিতকরণ বা অপসারণ হতে পারে; গুরুতর লঙ্ঘনে রিফান্ড ছাড়াই তাৎক্ষণিক অপসারণ হতে পারে।', 'Violations may lead to warnings, suspension, or removal; serious violations may result in immediate removal without refund.'),
      ],
    },
    privacy: {
      title: P('গোপনীয়তা নীতি', 'Privacy Policy'),
      aud: 'both',
      intro: P('আপনার অ্যাকাউন্ট, কোর্স, পেমেন্ট, সময়সূচি ও সাপোর্ট চালাতে আমরা আপনার নাম, ইমেইল ও ফোন নম্বর সংগ্রহ করি।', 'We collect your name, email, and phone number to run your account, courses, payments, schedule and support.'),
      points: [
        P('তথ্য যেমন Google লগইন থেকে আসে। পেমেন্ট গেটওয়ে (EPS) পরিচালনা করে; আমরা কার্ড বা ব্যাংকের তথ্য দেখি না বা রাখি না।', 'Information comes, for example, from Google sign-in. Payment is handled by the gateway (EPS); we do not see or store card or bank details.'),
        P('আপনার তথ্য শুধু সেবা দিতে ও উন্নত করতে ব্যবহার হয় এবং কখনো বিক্রি করা হয় না।', 'Your information is used only to provide and improve the service and is never sold.'),
        P('মেন্টররা নিজের কোর্সে এনরোল করা স্টুডেন্টের শুধু নাম দেখেন — ফোন বা ইমেইল নয়। অ্যাডমিনরা প্ল্যাটফর্ম চালাতে ও সমস্যা সমাধানে যতটা দরকার ততটা দেখেন।', 'Mentors see only the name of students enrolled in their courses — not phone or email. Admins see what is needed to run the platform and resolve issues.'),
        P('অ্যাকাউন্ট সক্রিয় থাকা পর্যন্ত, বা আইনি, হিসাব ও বিরোধ নিষ্পত্তির প্রয়োজনে যতদিন দরকার, আমরা তথ্য রাখি।', 'We keep your data as long as your account is active or as needed for legal, accounting and dispute purposes.'),
        P('প্রোফাইলে আপনি নাম ও ফোন দেখতে ও সংশোধন করতে পারবেন; অন্য পরিবর্তন বা মুছে ফেলার অনুরোধ সাপোর্টে জানাতে পারবেন (আইনি শর্ত সাপেক্ষে)।', 'You can view and correct your name and phone in your profile; request other changes or deletion through Support (subject to legal requirements).'),
        P('আমরা তথ্য সুরক্ষায় যুক্তিসঙ্গত ব্যবস্থা নিই, তবে কোনো অনলাইন সেবা নিরঙ্কুশ নিরাপত্তার নিশ্চয়তা দিতে পারে না।', 'We use reasonable measures to protect your data, but no online service can guarantee absolute security.'),
      ],
    },
    referral: {
      title: P('রেফারেল ও ওয়ালেট নীতি', 'Referral & Wallet Policy'),
      aud: 'both',
      intro: P('রেফারেল কোড ও তা থেকে পাওয়া ছাড় বা বোনাস শুধু যোগ্য, সফলভাবে সম্পন্ন ক্রয়ে প্রযোজ্য।', 'Referral codes and any resulting discount or bonus apply only to eligible, successfully completed purchases.'),
      points: [
        P('নতুন-স্টুডেন্ট ছাড় রেফার করা স্টুডেন্টের যোগ্য প্রথম ক্রয়ে প্রযোজ্য; রেফারকারীর বোনাস সেই ক্রয় সফল হওয়ার পর যোগ হয়।', 'A new-student discount applies to the referred student’s qualifying first purchase; the referrer’s bonus is credited after that purchase succeeds.'),
        P('ওয়ালেট ব্যালেন্স ও বোনাসের প্ল্যাটফর্মে অনুমোদিত ব্যবহার ছাড়া নগদ মূল্য নেই এবং নির্দিষ্ট ক্যাশ-আউট সুবিধা না থাকলে হস্তান্তর বা উত্তোলন করা যায় না।', 'Wallet balances and bonuses have no cash value except as allowed on the platform and cannot be transferred or withdrawn unless a specific cash-out option is offered.'),
        P('প্রতারণা, নিজে-নিজেকে রেফার বা অপব্যবহার করে পাওয়া বোনাস/ছাড় বাতিল হতে পারে এবং অ্যাকাউন্ট স্থগিত হতে পারে।', 'Bonuses/discounts obtained through fraud, self-referral, or abuse may be reversed, and the account may be suspended.'),
        P('Chaatro যেকোনো সময় রেফারেল প্রোগ্রাম পরিবর্তন, স্থগিত বা বন্ধ করতে পারে, এবং বোনাসে সীমা বা মেয়াদ বসাতে পারে।', 'Chaatro may change, pause, or end the referral program at any time, and may set limits or expiry on bonuses.'),
      ],
    },
  };

  window.POLICY_ORDER = ['terms', 'payment', 'refund', 'claims', 'service', 'schedule', 'info', 'content', 'conduct', 'privacy', 'referral'];
  /* the compact set shown under the EPS banner in the footer (the merchant policies EPS expects to be visible) */
  window.EPS_POLICIES = ['terms', 'refund', 'payment', 'privacy'];

  /* The public FAQ. Flat list of { q, a } with {bn,en}; rendered on #faq. Replaces the earlier sample FAQ in place. */
  const FAQ = [
    { q: P('কোর্সের টাকা কীভাবে দেব?', 'How do I pay for a course?'), a: P('কোর্স ও ফরম্যাট বেছে আমাদের গেটওয়ে (EPS)-এর মাধ্যমে নিরাপদে দিন। পেমেন্ট সফল হলেই এনরোলমেন্ট নিশ্চিত হয়।', 'Choose the course and format, then pay securely through our gateway (EPS). Your enrollment is confirmed once payment succeeds.') },
    { q: P('মাসে মাসে দেওয়া যায়?', 'Can I pay monthly?'), a: P('হ্যাঁ, যেখানে মেন্টর কিস্তির সুবিধা দেন। প্রতি মাস নির্ধারিত তারিখে দিতে হবে, নইলে পরের ক্লাস বন্ধ থাকে।', 'Yes, where the mentor offers instalments. Each month must be paid by its due date, or the next class is blocked.') },
    { q: P('টাকা কাটল কিন্তু এনরোল হলো না — কী করব?', 'I was charged but not enrolled — what do I do?'), a: P('সাধারণত এটা নিজে থেকেই নিষ্পত্তি হয়। ৩ কর্মদিবসে না হলে লেনদেনের তথ্যসহ সাপোর্টে জানান, রিফান্ড হবে।', 'This usually auto-settles. If it isn’t resolved within 3 working days, contact Support with your transaction details for a refund.') },
    { q: P('একই কোর্স দুবার কেনা যায়?', 'Can I buy the same course twice?'), a: P('না। প্রতি অ্যাকাউন্টে এক কোর্সে একটি সক্রিয় এনরোলমেন্ট; মাসিক কিস্তি ডুপ্লিকেট নয়।', 'No. One active enrollment per course per account; monthly instalments are not duplicates.') },
    { q: P('আমার ক্লাসের লিংক কোথায়?', 'Where is my class link?'), a: P('আপনার শিডিউলে ও কোর্স পেজে। জয়েন বাটন ক্লাসের সময়ে, শুধু এনরোল করা স্টুডেন্টদের জন্য আসে।', 'In your Schedule and on the course page. The Join button appears at class time, for enrolled students only.') },
    { q: P('পরের ক্লাস দেখছি না কেন?', 'Why can’t I see the next class?'), a: P('আগে আগের ক্লাসের সংক্ষিপ্ত রিভিউ দিতে হবে; তাহলে পরেরটা খোলে।', 'You must submit a short review of your previous class first; this unlocks the next one.') },
    { q: P('ক্লাস বাতিল/রিশিডিউল হলো — এখন?', 'A class was cancelled or rescheduled — what now?'), a: P('ক্যালেন্ডারে পরিবর্তন দেখবেন। সম্ভব হলে মেন্টর মেকআপ ক্লাসের ব্যবস্থা করবেন।', 'You’ll see the change in your calendar. Mentors should arrange a make-up class where possible.') },
    { q: P('ক্লাস কি রেকর্ড হয়?', 'Are classes recorded?'), a: P('সাধারণত না। কোনো রেকর্ডিং শেয়ার হলে তা মেন্টরের বিবেচনায়, আপনার ব্যক্তিগত অধ্যয়নের জন্য।', 'Generally no. Any shared recording is at the mentor’s discretion, for your personal study.') },
    { q: P('রিফান্ড পাব?', 'Can I get a refund?'), a: P('ক্লাস শুরু হলে কোর্স সাধারণত ফেরতযোগ্য নয়। দ্বিগুণ চার্জ, এনরোলমেন্ট ব্যর্থ, বা ক্লাস শুরুর আগে বাতিল হলে পুরো রিফান্ড। মেন্টর প্রতিশ্রুতি অনুযায়ী না দিলে রিফান্ড/ক্রেডিট দাবি করতে পারবেন।', 'Courses are generally non-refundable once classes begin. Full refunds apply to double charges, failed enrollments, or a pre-start cancellation. You can claim a refund/credit if the mentor fails to deliver as promised.') },
    { q: P('মেন্টর ঠিকমতো পড়াচ্ছেন না — কী করব?', 'The mentor isn’t teaching properly — what can I do?'), a: P('৭ দিনের মধ্যে বিস্তারিতসহ সাপোর্টে অভিযোগ জানান। আমরা যাচাই করে মেকআপ ক্লাস, ক্রেডিট বা রিফান্ড দিতে পারি।', 'Raise a complaint through Support within 7 days, with details. We review each case and may offer a make-up class, credit, or refund.') },
    { q: P('রিফান্ড হতে কতদিন?', 'How long does a refund take?'), a: P('অনুমোদিত রিফান্ড ৭–১০ কর্মদিবসে মূল পেমেন্ট মাধ্যমে পৌঁছায়।', 'Approved refunds reach your original payment method within 7–10 working days.') },
    { q: P('নাম বা ফোন কীভাবে বদলাব?', 'How do I change my name or phone?'), a: P('প্রোফাইল থেকে। ইমেইল বদলানো যায় না; দরকার হলে সাপোর্টে জানান।', 'In your Profile. Email can’t be changed; contact Support if needed.') },
    { q: P('আমার তথ্য কে দেখে?', 'Who can see my information?'), a: P('মেন্টররা শুধু আপনার নাম দেখেন। আমরা কখনো আপনার তথ্য বিক্রি করি না (গোপনীয়তা নীতি দেখুন)।', 'Mentors see only your name. We never sell your data (see the Privacy Policy).') },
    { q: P('১-টু-১ আর গ্রুপ ক্লাসের পার্থক্য কী?', 'What’s the difference between 1-to-1 and group classes?'), a: P('১-টু-১ ক্লাসে একজন মেন্টর একজন শিক্ষার্থীকে পড়ান — বেশি মনোযোগ, বেশি খরচ। গ্রুপ ক্লাসে একসাথে কয়েকজন শিক্ষার্থী থাকে — খরচ কম।', 'In 1-to-1, one mentor teaches one student — more attention, higher cost. A group class has several students together — lower cost.') },
    { q: P('মেন্টর হিসেবে টাকা কবে পাব?', '(Mentors) When do I get paid?'), a: P('সফল এনরোলমেন্টের পর পেআউট নির্ধারিত সময়সূচিতে হয়; খোলা অভিযোগের সাথে যুক্ত অর্থ আটকে রাখা হতে পারে।', 'Payouts follow the payout schedule after successful enrollments; amounts tied to open complaints may be held.') },
  ];
  /* replace the sample FAQ in place so the existing #faq page shows these (FAQS is a const global from data.js) */
  try { FAQS.length = 0; FAQ.forEach(x => FAQS.push(x)); } catch (e) { window.FAQS = FAQ; }
  window.FAQ_LIST = FAQ;
})();
