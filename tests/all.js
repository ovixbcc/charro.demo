/* Runs every check in this folder and says, in one line, whether the site is still sound.
   node tests/all.js   (or: npm test, from inside tests/)
   Exit code 0 = everything passed, 1 = something broke. */
const { execFileSync } = require('child_process');
const path = require('path');

/* 1) the server suites: each one prints "N passed, M failed" and exits non-zero on a failure */
const SUITES = [
  ['demo.js', 'free introductory classes: mentor times and link, booking, several students per time, one-hour cut-off, cancel, move, 15-minute link, done/cancelled by who joined, e-mails, reminder, admin list'],
  ['sections.js', 'course sections: add a batch, its own days/time/start, same price, 7 seats (1 for 1-to-1), full batch closed'],
  ['onboarding.js', 'mentor onboarding: private Drive links, profile ready, new course/section gates, nothing private reaches the public site'],
  ['viewas.js', 'view as: a super admin opens a mentor or student read-only (signed 30-minute pass, logged, nothing can be changed or paid)'],
  ['payoutlock.js', 'payouts: server never pays a mentor more than earned (create/approve/edit), one ledger, referral separate'],
  ['paymentfilters.js', 'payments table: filter by status, course, mentor, payment type + search, safe ids'],
  ['browser-next.js', 'the next-class card on the mentor and student dashboards in a real browser: countdown, the Start / Join button and when it opens, the missing-link note, phone layout'],
  ['mentormenu.js', 'the mentor menu: ten items (Write a blog, Support and Policies on their own), every old page still there'],
  ['browser-admhome.js', 'the admin dashboard as a control room in a real browser: what waits, search, pins, tiles for every part, the grouped menu, phone layout, levels'],
  ['classmail.js', 'the e-mail before a class: mentor and paying students, about half an hour before, once only, a button to the class\'s own address; that address opens the classroom or passes on to the mentor\'s link'],
  ['video.js', 'class video: the admin\'s choice per kind of class (classroom or the mentor\'s own link), one course\'s own choice, the engine, who may change what, nothing rewritten'],
  ['classroom.js', 'the on-site video classroom: who gets in and when, one private room per class, the key stays on the server, no test room on live'],
  ['browser-classroom.js', 'the on-site classroom in a real browser: login, every closed-class message, the class inside the page, leaving and rejoining, the class-link card'],
  ['room.js', 'course room: files, messages, attendance, who may see what'],
  ['rec.js', 'class schedule: a class added by hand is kept only while it matches the course'],
  ['ord.js', 'payments left hanging are settled with the gateway'],
  ['seats.js', 'seats: never more students than the class size (group 7, 1-to-1 = 1), a paying student holds a seat, last-seat race, bundles, one source for the class size'],
  ['browser-portalload.js', 'the 1.1 MB of portal scripts load only for a signed-in person or a portal page, in order; a visitor on the public pages never downloads them'],
  ['mentorintent.js', 'a person who signed in to become a mentor but has not applied lands on the application page at every login'],
  ['buy.js', 'who may buy a course (an admin, a mentor, and the course owner may not)'],
  ['contactmail.js', 'a saved contact message is also e-mailed to hello@chaatro.com'],
  ['freecourse.js', 'a course marked free: nothing is charged whatever prices are typed, no instalment, no referral bonus, enrolled at once'],
  ['browser-freecourse.js', 'the free course in a browser: the tick on the course form, the card, the course page and the checkout'],
  ['apply.js', 'who may apply to teach (an admin may not)'],
  ['subs.js', 'instalment courses: what is due, when, extensions, waivers, who is locked out'],
  ['subpay.js', "the student's instalment notice, the locked class, and the payment screen"],
  ['timeout.js', 'no call to Supabase, the gateway or Zoom may hang without a deadline'],
  ['throttle.js', 'guessing coupon codes is rationed, without blocking a real person'],
  ['errors.js', 'a broken page reports itself, carrying nothing identifying'],
  ['share.js', "the company's share of a sale: the default, Settings, and a rate set for one mentor"],
  ['photo.js', "a mentor's picture: the verified one first, a picture on this site next, nothing else ever"],
  ['homereviews.js', 'the home page review row: approved, five-star, newest first, one per student per course'],
  ['homegrid.js', 'the home course grid stops at six rows, whatever fits in a row'],
  ['earnings.js', "the mentor's earnings: their rate, who paid what, course by course, the split, who is behind"],
  ['adminnav.js', 'the admin sidebar: one Settings heading that opens its pages underneath'],
  ['payouts.js', 'admin payouts: total, due (5 a page) and done; subscriptions and payments in one section'],
  ['find.js', 'searching the admin lists: by id, phone, e-mail, transaction, a date range, rows a page'],
  ['findui.js', 'the bar above each admin table, in a real DOM: search, dates, rows a page, page numbers'],
  ['applyphone.js', 'a mentor who gave a phone number on the application is not asked for it again'],
  ['formsphone.js', 'the mentor application saves the mobile number on the account (once)'],
  ['reminders.js', 'instalment reminders: 7-2 days, the day before, when the course closes; each once, a skipped day is caught up'],
  ['bundle.js', 'a bundle order covers every course in the bundle: files, messages and the paid-course list'],
  ['browser-coursepreview.js', 'admin "View course": a waiting course opens as the website course page, with Approve / Reject; nothing is listed, sold or saved until decided'],
  ['browser-authreturn.js', 'coming back from Google lands on the page the sign-in started from, even when the account lookup is very slow'],
  ['newapp.js', 'a new mentor application sends the reviewers an e-mail; a mail problem never fails the application'],
  ['account.js', 'an admin corrects an account phone number and picture: who may, on whom, what is accepted, and the log'],
  ['browser-acctbox.js', 'Mentors CRM View: the phone the mentor gave is shown; a Super/Academic admin can change the phone and the photo'],
  ['noavatar.js', 'a signed-in request does not read the profile picture unless it is the profile call; polling pauses in hidden tabs'],
  ['sharefile.js', 'one course file given to every section of the course in one go; who can open it; nothing leaks to other mentors or courses'],
  ['seeddemo.js', 'the large staging demo SQL only adds, is marked staging-only, and its pictures exist'],
  ['seedtest.js', 'the compact staging test data: only adds, stops on live, what it promises is there, no mail to its invented accounts'],
  ['flagship.js', 'Flagship Mentor tag: only a custom company share of exactly 10% marks a mentor; the number is never published'],
  ['leads.js', 'marketing step 1: a saved form is one Meta event and one GA4 generate_lead, never on failure; ?track_debug=1 prints every event'],
  ['attribution.js', 'marketing step 2: first/last touch kept 90 days, cleaned on the server, saved with forms, first sign-in and orders; admin Source column, filters and Sources summary'],
  ['formsattr.js', 'forms save when no attribution is sent and the attribution column is missing (mentor, contact, institution)'],
  ['descplain.js', 'course description box: plain text only (no bold / italic / list buttons)'],
  ['browser-demo.js', 'free introductory classes in a real browser: the profile button, login prompt, booking window and confirmation, the mentor Intro class page, the admin Demo classes list'],
  ['affiliate.js', 'affiliate partners, step 1: who may apply, the form and NID pictures, what the applicant sees, approve / reject, the role, own commission, settings'],
  ['browser-affiliate.js', 'affiliate partners in a real browser: footer link, application page and its states, the admin page'],
  ['webinar.js', 'webinars: the admin card, registering with phone and district, who sees what (public / host mentor / admin), the joining link and the reminder run'],
  ['webquestions.js', 'a webinar\'s custom questions: the eight answer types and their limits, answering when registering, who sees the answers, locked for the mentor after approval'],
  ['browser-webinar.js', 'webinars in a real browser: public page and home strip, registering, the Join button, the mentor list of names, the admin page'],
  ['browser-webquestions.js', 'custom questions in a real browser: shown to a visitor without a submit button, the form after login, the mentor\'s editor, the answers for the mentor and the admin'],
  ['browser-webpast.js', 'webinars after their date in a real browser: past webinars stay listed, "Not accepting any responses" from the start time, no form or login button'],
  ['affmanager.js', 'affiliate managers: promote / take back, manager code, partners under a manager, manager commission and refunds, what a manager may see, payments'],
  ['browser-affmanager.js', 'affiliate managers in a real browser: the two portal tabs, the manager page, "Your manager" card, manager link on the application, admin sections and payouts'],
  ['browser-nocourse.js', 'a student with no course: two next-step buttons, the intro-class course list, and the chat button never on top of the side menu'],
  ['browser-adminui.js', 'the admin panel shared look: one style for form controls, labels above boxes, cards coloured by meaning, quick dates on every From/To'],
  ['browser-onboard.js', 'mentor launch checklist in a real browser: missing items named and marked, Fix this buttons, unsaved Web profile warned, silent save failures reported'],
  ['browser-upload.js', 'mentor application files in a real browser: large photo made small, photo first, right file type, failed uploads tried again'],
  ['browser-mentorgroup.js', 'mentor profile in the Mentors CRM: group drop-down above the company share, moves the mentor between payment-term groups'],
  ['ogimage.js', 'shared links: own preview picture for course, mentor, post and the new /become-a-mentor page'],
  ['internal.js', 'staff browsers (admin sign-in cookie, ?track_internal) never load or send Meta Pixel / GA4; debug still prints'],
  ['adminmail.js', 'an admin writes to one student or mentor: who may, what is checked, files, log; and the Not applied yet list that leaves the Students CRM'],
  ['mailgroup.js', 'email a mentor group: the five groups, who is in each, a test mail, batches, the 24-hour duplicate guard, a key per person, the log'],
  ['enrolled.js', 'Students CRM Enrolled / Not enrolled (free courses count); the Become a mentor link at the bottom of the student portal'],
  ['cadetpage.js', 'Cadet page edited from admin: saved text, facts box, sections, FAQ items and FAQPage data, picture address, built-in fallbacks, admin editor, website view'],
  ['browser-adminmail.js', 'Mentors CRM Not applied yet tab, the Email box (subject, message, files) and the Students CRM Email button'],
  ['terms.js', 'payment terms: every kind, the by-student term, the start date, the order of the rules, and the mentor ledger that uses them'],
  ['browser-terms.js', 'an admin creates a by-student payment term for a mentor group; what is saved is complete and valid'],
  ['twoclass.js', 'two classes on the same day: the optional second time, the 30-minute gap rule, and the class schedule that follows it'],
  ['mentorlist.js', 'a mentor with a complete profile is in the public catalog without a course; incomplete, banned and non-mentor accounts are not'],
  ['browser-mentorlist.js', 'a mentor without a course in a real browser: home page, Teachers page and profile page, desktop and mobile'],
  ['browser-cadetbanner.js', 'home banner Next Cadet: both buttons, the cadet course list, and /mentors/cadet listing only cadet mentors'],
  ['browser-thumb.js', 'course thumbnails in a real browser are shown whole at 16:9, with nothing drawn over them, desktop and mobile'],
  ['thumbs.js', 'uploaded program and subject pictures leave /api/catalog and are served one by one as cached images'],
  ['popularity.js', 'home order: cadet college first, then by number of courses (programs, subjects, mentors) and by enrollment'],
  ['progorder.js', 'program order: cadet college first; courses follow it'],
  ['pixel.js', 'Meta Pixel + Google Tag Manager (GA4): off without an ID, page views on every route, a purchase counted once, sign-up once per new account'],
  ['herotimer.js', 'the top banner: four slides (cadet college admission added), every 3 seconds, back to the first'],
  ['browser-homeanim.js', 'the home page animation in a real browser: white, 12-second loop of dots, captions in both languages, the button, less-motion setting, desktop and mobile'],
  ['mail.js', 'e-mail: receipt once to the buyer, mentor approval with the onboarding guide, rejection, course live, daily reminder locked behind a secret, a provider failure never breaks anything'],
  ['social.js', 'optional social links on the web profile and the icon card at the end of the public profile'],
  ['vercelfiles.js', 'every file the search-engine pages read from disk is shipped to Vercel with the function (vercel.json includeFiles)'],
  ['seopages.js', 'search-engine pages: /about /faq /contact /how-it-works /policies/<name> with their own title, text and structured data; clicks, back button and old #-links keep working'],
  ['mentor.js', 'Teacher is called Mentor everywhere; the become-a-mentor banner and slide show only to visitors who are not signed in'],
  ['mycourses.js', 'My Courses in the top menu: signed-in students and mentors only, each to their own course page'],
  ['subjects.js', 'skill subjects in two groups with search; the mentor application has no video link'],
  ['tblog.js', "a mentor's profile shows their published posts; one price a card; English by default"],
];

/* 2) every page of every portal, opened in a real DOM, must draw without a single error */
const PAGES = {
  visitor: '#home,#teachers,#courses,#become-teacher,#blog,#faq,#how-it-works,#about,#contact',
  /* #a-analytics is left out: its page reads a large nested payload that this harness does not
     fake yet. Worth adding — it is the one admin page without cover. */
  admin: '#a-home,#a-classes,#a-applications,#a-teachers,#a-courses,#a-programs,#a-students,#a-payments,#a-payouts,#a-subs,#a-holidays,#a-content,#a-pricing,#a-referral,#a-reviews,#a-support,#a-policies,#a-staff,#a-errors,#a-export,#a-settings,#a-website',
  student: '#s-home,#s-courses,#s-schedule,#s-attendance,#s-messages,#s-blog,#s-profile,#s-refer,#s-pay,#s-support,#s-notices,#s-policies',
  pending: '#t-home,#t-onboard,#t-courses,#t-new,#t-schedule,#t-students,#t-notices,#t-earnings,#t-coupons,#t-reviews,#t-support,#t-policies,#t-profile,#t-files,#t-messages,#t-blog',
  teacher: '#t-home,#t-onboard,#t-courses,#t-new,#t-schedule,#t-students,#t-notices,#t-earnings,#t-coupons,#t-reviews,#t-support,#t-policies,#t-profile,#t-files,#t-messages,#t-blog',
};

const run = (file, env) => {
  try { return { ok: true, out: execFileSync(process.execPath, [path.join(__dirname, file)], { encoding: 'utf8', cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, env || {}), timeout: 180000 }) }; }
  catch (e) { return { ok: false, out: (e.stdout || '') + (e.stderr || '') + (e.message || '') }; }
};

let broke = 0;
console.log('--- server checks ---');
SUITES.forEach(([f, what]) => {
  const r = run(f);
  const line = (r.out.trim().split('\n').pop() || '').trim();
  if (!r.ok || /[1-9]\d* failed/.test(line)) { broke++; console.log('BROKEN  ' + f + '  (' + what + ')\n' + r.out); }
  else console.log('ok      ' + f.padEnd(12) + line + '   — ' + what);
});

console.log('\n--- every page draws cleanly ---');
Object.keys(PAGES).forEach(mode => {
  const r = run('run.js', Object.assign({ TEST_MODE: mode === 'admin' ? 'student' : mode, TEST_HASHES: PAGES[mode], BOUGHT: '1' }, mode === 'admin' ? { ROLE: 'admin' } : {}));
  let bad = [], count = 0;
  try { const j = JSON.parse(r.out); count = (j.pages || []).length;
    bad = (j.pages || []).filter(p => (p.newErrors || []).length || p.len < 20).map(p => p.hash).concat(j.errors || []); }
  catch (e) { bad = ['could not read the result: ' + r.out.slice(0, 300)]; }
  if (!r.ok || bad.length) { broke++; console.log('BROKEN  ' + mode + ': ' + JSON.stringify(bad)); }
  else console.log('ok      ' + mode.padEnd(10) + count + ' pages, no errors');
});

console.log('\n' + (broke ? broke + ' CHECK(S) BROKEN — do not deploy' : 'Everything passed.'));
process.exit(broke ? 1 : 0);
