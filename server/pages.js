/* Server-side pages for search engines: /about, /faq, /contact, /how-it-works and /policies/<name>.
   The text comes from the SAME files the website uses (js/i18n.js, js/data.js, js/policies.js), so there is one
   source of truth. The page is the normal index.html with its own title, description, canonical address, structured
   data and the real text already inside <main id="app">; the website's script then takes over exactly as before.
   Nothing here touches the database, logins or payments. If anything fails, the caller redirects to the old
   #-address, so a visitor never sees an error. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ORIGIN = 'https://www.chaatro.com';
const ROOT = path.join(__dirname, '..');

/* Every file this module reads from disk. Vercel only ships a file with the function when vercel.json lists it under
   functions -> api/public.js -> includeFiles; a file missing there makes every search-engine page fall back to the home page
   and the sitemap fail. tests/vercelfiles.js checks the two lists against each other. */
const SCRIPTS = ['js/data.js', 'js/i18n.js', 'js/policies.js', 'js/cadet-page.js'];
const SHELL_FILE = 'index.html';
const FILES = [SHELL_FILE].concat(SCRIPTS);
let CONTENT = null, SHELL = null;
function content() {
  if (CONTENT) return CONTENT;
  const win = {};
  const ctx = vm.createContext({ window: win, console: { log() {}, warn() {}, error() {} }, localStorage: { getItem() { return null; }, setItem() {} }, document: {}, navigator: {} });
  SCRIPTS.forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  CONTENT = vm.runInContext('({ I: I, DAYS: DAYS, slug: chSlug, coursePath: chCoursePath, mentorPath: chMentorPath, find: chFind, FAQS: FAQS, POLICIES: window.POLICIES || {}, ORDER: window.POLICY_ORDER || Object.keys(window.POLICIES || {}), CADET: window.CHCADET })', ctx);
  return CONTENT;
}
function shell() { return SHELL || (SHELL = fs.readFileSync(path.join(ROOT, SHELL_FILE), 'utf8')); }

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = o => JSON.stringify(o).replace(/</g, '\\u003c');
const SITE = 'ছাত্র.com';

/* the pages: slug -> how to build it. lang is 'en' or 'bn' (only 'en' is routed for now). */
function build(name, slug, lang, rec) {
  const C = content(), I = C.I[lang] || C.I.en, L = o => (o && (o[lang] || o.en)) || '';
  const t = k => I[k] || '';
  const bn = lang === 'bn', x = (b, e) => bn ? b : e;
  const crumb = [[t('nav_home'), '/']];
  let path_, title, desc, h1, lead, body = '', extra = [], image = '', boot = null;

  if (name === 'about') {
    path_ = '/about'; h1 = t('nav_about'); lead = t('ab_d');
    title = x('আমাদের কথা – ছাত্র.com', 'About us – ছাত্র.com (Chaatro), live online classes in Bangladesh');
    desc = x('ছাত্র.com কী, কাদের জন্য আর কীভাবে কাজ করে। সারা বাংলাদেশের শিক্ষার্থীদের জন্য ১-টু-১ ও গ্রুপ লাইভ অনলাইন ক্লাস।', 'What ছাত্র.com (Chaatro) is, who it is for and how it works: 1-to-1 and group live online classes with the best teachers across Bangladesh.');
    body = `<section><h2>${esc(t('ab_t1'))}</h2><p>${esc(t('ab_p1'))}</p><h2>${esc(t('ab_t2'))}</h2><p>${esc(t('ab_p2'))}</p>
<ul>${[1, 2, 3, 4].map(i => `<li><b>${esc(t('ab_k' + i))}:</b> ${esc(t('ab_v' + i))}</li>`).join('')}</ul></section>
<section><h2>${esc(t('ab_t3'))}</h2>${[1, 2, 3].map(i => `<h3>${esc(t('ab_w' + i + 't'))}</h3><p>${esc(t('ab_w' + i + 'd'))}</p>`).join('')}</section>`;
  } else if (name === 'how-it-works') {
    path_ = '/how-it-works'; h1 = t('nav_how'); lead = t('hw_d');
    title = x('কীভাবে কাজ করে – ছাত্র.com', 'How it works – ছাত্র.com (Chaatro) online classes');
    desc = x('কোর্স বেছে নেওয়া থেকে লাইভ ক্লাসে যোগ দেওয়া পর্যন্ত ছাত্র.com-এর সহজ ধাপগুলো। ১-টু-১ আর গ্রুপ ক্লাসের পার্থক্যও দেখুন।', 'From choosing a course to joining the live class: the simple steps on ছাত্র.com. Compare 1-to-1 and group classes too.');
    body = `<section><h2>${esc(t('hw_student'))}</h2><ol>${[1, 2, 3, 4, 5].map(i => `<li><b>${esc(t('hw_s' + i + 't'))}</b> ${esc(t('hw_s' + i + 'd'))}</li>`).join('')}</ol></section>
<section><h2>${esc(t('hw_class'))}</h2><ul>${[1, 2, 3, 4].map(i => `<li>${esc(t('hw_c' + i))}</li>`).join('')}</ul></section>
<section><h2>${esc(t('fmt_t'))}</h2><p>${esc(t('fmt_d'))}</p><table><thead><tr><th></th><th>${esc(t('one_fmt'))}</th><th>${esc(t('group_fmt'))}</th></tr></thead><tbody>
<tr><th>${esc(t('cmp_size'))}</th><td>${bn ? '১' : '1'}</td><td>${bn ? '৭' : '7'}</td></tr><tr><th>${esc(t('cmp_cost'))}</th><td>${esc(t('cmp_high'))}</td><td>${esc(t('cmp_low'))}</td></tr>
<tr><th>${esc(t('cmp_focus'))}</th><td>${esc(t('cmp_full'))}</td><td>${esc(t('cmp_share'))}</td></tr><tr><th>${esc(t('cmp_chat'))}</th><td>${esc(t('cmp_chat1'))}</td><td>${esc(t('cmp_chatg'))}</td></tr>
<tr><th>${esc(t('cmp_rec'))}</th><td colspan="2">${esc(t('cmp_rec_v'))}</td></tr></tbody></table></section>`;
  } else if (name === 'faq') {
    path_ = '/faq'; h1 = t('nav_faq'); lead = t('faq_d');
    title = x('প্রশ্নোত্তর – ছাত্র.com', 'FAQ – ছাত্র.com (Chaatro): classes, payment and mentors');
    desc = x('ছাত্র.com নিয়ে শিক্ষার্থী, অভিভাবক ও মেন্টরদের সাধারণ প্রশ্নের উত্তর: ক্লাস, পেমেন্ট, রিফান্ড ও আরও অনেক কিছু।', 'Answers to common questions from students, parents and teachers about ছাত্র.com: classes, payment, refunds and more.');
    body = `<section>${C.FAQS.map(f => `<h2>${esc(L(f.q))}</h2><p>${esc(L(f.a))}</p>`).join('')}</section><section><h2>${esc(t('faq_more'))}</h2><p>${esc(t('faq_more_d'))} <a href="/contact">${esc(t('nav_contact'))}</a></p></section>`;
    extra.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: C.FAQS.map(f => ({ '@type': 'Question', name: L(f.q), acceptedAnswer: { '@type': 'Answer', text: L(f.a) } })) });
  } else if (name === 'cadet-college-admission') {
    /* the words come from the admin's "Cadet page" settings (rec) joined with the built-in text; js/cadet-page.js is shared with the website */
    const K = C.CADET, R = K.resolve(rec, lang, I);
    path_ = '/cadet-college-admission'; h1 = R.h1; lead = R.lead; title = R.title; desc = R.desc; image = ogImg(R.img);
    body = K.heroHtml(R) + K.factsHtml(R, lang) + K.sectionsHtml(R)
      + `<section class="cd-sec"><h2>${esc(x('সাধারণ প্রশ্নোত্তর', 'Frequently asked questions'))}</h2>${R.faq.map(f => `<h3>${esc(f.q)}</h3>${K.rich(f.a)}`).join('')}</section>
<section class="cd-sec"><h2>${esc(t('cd_cta_t'))}</h2><p>${esc(t('cd_cta_d'))}</p><p><a href="/courses">${esc(t('cd_btn1'))}</a> · <a href="/contact">${esc(t('cd_btn2'))}</a></p></section>`;
    /* the FAQ data is made from the FAQ items shown on the page, so the two can never differ */
    extra.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: R.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: K.plain(f.a) } })) });
    if (R.updated) extra.push({ '@context': 'https://schema.org', '@type': 'WebPage', name: title, description: desc, dateModified: R.updated, inLanguage: lang });
    boot = rec && typeof rec === 'object' ? { id: 'cadet', img: R.img, bn: rec.bn || {}, en: rec.en || {} } : null;
  } else if (name === 'become-mentor') {
    /* the "Become a mentor" page: it has its own address so a shared link shows its own preview card (the old #become-teacher address keeps working) */
    path_ = '/become-a-mentor'; h1 = t('bt_t'); lead = t('bt_d');
    title = x('ছাত্র.com-এ মেন্টর হিসেবে যোগ দিন', 'Become a mentor – teach live online on ছাত্র.com (Chaatro)');
    desc = shorten(t('bt_d'), 155);
    image = ORIGIN + '/img/og-become-teacher.jpg';
    body = `<section><h2>${esc(t('bt_steps_t'))}</h2><p>${esc(t('bt_d'))}</p><p><a href="/#become-teacher">${esc(t('nav_become'))}</a></p></section>`;
  } else if (name === 'contact') {
    path_ = '/contact'; h1 = t('nav_contact'); lead = t('ct_d');
    title = x('যোগাযোগ – ছাত্র.com', 'Contact – ছাত্র.com (Chaatro)');
    desc = x('প্রশ্ন বা সহায়তার জন্য ছাত্র.com-এর টিমকে লিখুন। ইমেইল, ফোন ও ঠিকানা এখানে।', 'Write to the ছাত্র.com team for questions or help. Email, phone and address are here.');
    body = `<section><ul><li><b>${esc(t('ct_email'))}:</b> <a href="mailto:hello@chaatro.com">hello@chaatro.com</a></li>
<li><b>${esc(x('ফোন', 'Phone'))}:</b> <a href="tel:01618630645">01618-630645</a></li>
<li><b>${esc(t('ft_addr_t'))}:</b> ${esc(t('ft_addr'))}</li></ul></section>`;
    extra.push({ '@context': 'https://schema.org', '@type': 'ContactPage', url: ORIGIN + '/contact', name: title });
  } else if (name === 'policy') {
    const p = C.POLICIES[slug];
    if (!p) return null;
    path_ = '/policies/' + slug; h1 = L(p.title); lead = '';
    title = L(p.title) + ' – ' + SITE;
    desc = String(L(p.intro)).slice(0, 155);
    body = `<section><p>${esc(L(p.intro))}</p><ol>${(p.points || []).map(pt => `<li>${esc(L(pt))}</li>`).join('')}</ol></section>`;
    crumb.push([x('নীতিমালা', 'Policies'), null]);
  } else if (name === 'home') {
    /* the Bangla home page (/bn): the same page as /, with Bangla title, description and address; the site fills in the rest in the browser */
    return { path: '/', title: x('ছাত্র.com (Chaatro) – সারা দেশের সেরা শিক্ষক, অনলাইনে', 'ছাত্র.com (Chaatro) – Best Teachers Across Bangladesh, Online'), desc: x('সারা বাংলাদেশের সেরা শিক্ষকদের সাথে লাইভ অনলাইন ক্লাস। ক্যাডেট কলেজ, BUET, মেডিকেলসহ সব ভর্তি প্রস্তুতি, আর SSC ও HSC।', 'Live online classes with the best teachers from across Bangladesh. Top preparation for Cadet College, BUET, medical and other admissions, plus SSC and HSC.'), html: '', ld: [] };
  } else return null;

  crumb.push([h1, ORIGIN.replace(/\/$/, '') + path_]);
  const links = [['/cadet-college-admission', t('nav_cadet')], ['/about', t('nav_about')], ['/how-it-works', t('nav_how')], ['/faq', t('nav_faq')], ['/contact', t('nav_contact')]]
    .concat(C.ORDER.map(s => ['/policies/' + s, L(C.POLICIES[s].title)]));
  const nav = `<nav aria-label="${esc(x('আরও পেজ', 'More pages'))}"><ul>${links.map(l => `<li><a href="${l[0]}">${esc(l[1])}</a></li>`).join('')}</ul></nav>`;
  const crumbsHtml = `<nav aria-label="breadcrumb"><a href="/">${esc(t('nav_home'))}</a> / <span>${esc(h1)}</span></nav>`;
  const html = `<div class="phead"><div class="wrap">${crumbsHtml}<h1>${esc(h1)}</h1>${lead ? `<p>${esc(lead)}</p>` : ''}</div></div><section class="sec"><div class="wrap prose">${body}${nav}</div></section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumb.filter(c => c[1] !== null).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1].indexOf('http') === 0 ? c[1] : ORIGIN + c[1] })) }].concat(extra);
  return { path: path_, title, desc, html, ld, image, boot };
}

/* the full page: index.html with this page's head tags and text */
function frame(p, lang) {
  const bn = lang === 'bn', pre = bn ? '/bn' : '';
  const en = ORIGIN + (p.path === '/' ? '/' : p.path), bnU = ORIGIN + (p.path === '/' ? '/bn' : '/bn' + p.path), url = bn ? bnU : en;
  let html = p.html, ld = p.ld;
  if (bn) {   /* every link and address on a Bangla page stays on the Bangla pages */
    html = html.replace(/href="\/(?!bn(?:\/|")|img\/|js\/|css\/)([^"]*)"/g, (m, r) => `href="/bn/${r}"`).replace(/href="\/bn\/"/g, 'href="/bn"');
    ld = JSON.parse(JSON.stringify(ld).replace(/https:\/\/www\.chaatro\.com\/(?!bn\/|bn"|img\/)([^"\\]*)/g, (m, r) => ORIGIN + (r ? '/bn/' + r : '/bn')));
  }
  let h = shell().replace(/\n\s*<link rel="alternate" hreflang="[^"]*" href="[^"]*">/g, '');   /* the home page's own language links are replaced by this page's */
  const set = (re, to) => { h = h.replace(re, () => to); };
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`);
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(p.desc)}">`);
  set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">\n  <link rel="alternate" hreflang="en" href="${en}">\n  <link rel="alternate" hreflang="bn" href="${bnU}">\n  <link rel="alternate" hreflang="x-default" href="${en}">`);
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(p.title)}">`);
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(p.desc)}">`);
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  set(/<meta property="og:locale" content="[^"]*">/, `<meta property="og:locale" content="${bn ? 'bn_BD' : 'en_US'}">\n  <meta property="og:locale:alternate" content="${bn ? 'en_US' : 'bn_BD'}">`);
  set(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(p.title)}">`);
  set(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(p.desc)}">`);
  /* the preview picture: the page's own (course cover, mentor photo, post cover, the become-a-mentor card), otherwise the site picture. A page other than the home page never keeps the home picture's description. */
  if (p.image) {
    set(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(p.image)}">`);
    set(/<meta property="og:image:secure_url" content="[^"]*">/, `<meta property="og:image:secure_url" content="${esc(p.image)}">`);
    set(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${esc(p.image)}">`);
    if (p.image.indexOf('/img/og-') < 0) { h = h.replace(/\n\s*<meta property="og:image:(type|width|height)" content="[^"]*">/g, ''); }   /* the size of a picture we did not make is unknown: leave it out */
  }
  if (p.path !== '/') set(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${esc(p.title)}">`);
  if (bn) set(/<html lang="en">/, '<html lang="bn">');
  set(/<\/head>/, ld.map(o => `<script type="application/ld+json">${jsonLd(o)}</script>\n`).join('') + (p.boot ? `<script type="application/json" id="cadet-data">${jsonLd(p.boot)}</script>\n` : '') + '</head>');
  set(/<main id="app"><\/main>/, `<main id="app">${html}</main>`);
  return h;
}
function render(name, slug, lang, rec) {
  const p = build(name, slug, lang || 'en', rec);
  return p ? frame(p, lang || 'en') : null;
}

/* ---- pages made from the live catalog: /courses, /course/<name>-<id>, /mentors, /mentor/<name>-<id> ---- */
const plain = t => String(t == null ? '' : t).replace(/\*\*?/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();
const taka = n => '৳' + Math.round(n).toLocaleString('en-US');
const shorten = (t, n) => { t = plain(t); return t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : t; };
const ownImg = u => (typeof u === 'string' && (/^\/(?:img|media)\/[A-Za-z0-9._\-\/]+\.(?:png|jpe?g|webp)$/i.test(u) || /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(u))) ? (u[0] === '/' ? ORIGIN + u : u) : '';
/* a picture a shared link may show: a file of ours, or a picture the site serves for a course / mentor (/api/public?thumb=… or ?tphoto=…) */
const ogImg = u => ownImg(u) || ((typeof u === 'string' && /^\/api\/public\?(?:thumb|tphoto)=[A-Za-z0-9_.\-]+(?:&v=[A-Za-z0-9]+)?$/.test(u)) ? ORIGIN + u : '');
let KAT = null;
const catalog = () => KAT || (KAT = require('./catalog'));

async function buildData(kind, param, lang) {
  const C = content(), I = C.I[lang] || C.I.en, L = o => (o && (o[lang] || o.en || o.bn)) || '';
  const t = k => I[k] || '', x = (b, e) => lang === 'bn' ? b : e;
  const v = (kind === 'blog' || kind === 'post' || kind === 'webinars' || kind === 'webinar') ? { courses: [], teachers: [], programs: [], subjects: [] } : await catalog().publicView();
  const courses = v.courses, teachers = v.teachers;
  const prog = id => (v.programs || []).find(p => p.id === id) || {}, subj = id => (v.subjects || []).find(p => p.id === id) || {};
  const tById = id => teachers.find(m => m.id === id);
  const cLink = c => `<a href="${C.coursePath(c)}">${esc(L(c.title))}</a>`;
  const frameLd = (arr, extra) => arr.concat(extra || []);
  const crumbs = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: ORIGIN + c[1] })) });
  const bc = (items) => `<nav aria-label="breadcrumb"><a href="/">${esc(t('nav_home'))}</a>${items.map(c => ` / ${c[1] ? `<a href="${c[1]}">${esc(c[0])}</a>` : `<span>${esc(c[0])}</span>`}`).join('')}</nav>`;
  const wrap = (head, body) => `<div class="phead"><div class="wrap">${head}</div></div><section class="sec"><div class="wrap prose">${body}</div></section>`;
  const dayList = c => (c.days || []).map(d => L(C.DAYS[d])).filter(Boolean).join(' · ');

  const progPath = id => '/courses/' + id;
  const blogSlug = b => [C.slug({ en: b.title, bn: b.title }), b.id].filter(Boolean).join('-');
  const blogPath = b => '/blog/' + blogSlug(b);
  const okImg = u => typeof u === 'string' && (/^\/(?:img|media)\/[A-Za-z0-9._\-\/]+\.(?:png|jpe?g|webp)$/i.test(u) || /^https:\/\/[^\s"'<>]{4,400}$/i.test(u)) ? (u[0] === '/' ? ORIGIN + u : u) : '';
  const loadBlogs = async () => (await require('./content').blogs()).filter(b => b && b.id && b.title);
  const paras = txt => String(txt || '').replace(/\*\*?/g, '').split(/\n\s*\n|\n/).map(y => y.trim()).filter(Boolean).map(y => `<p>${esc(y)}</p>`).join('');
  const CATN = { admission: ['ভর্তি প্রস্তুতি', 'Admission prep'], study: ['পড়ার কৌশল', 'Study tips'], exam: ['পরীক্ষা গাইড', 'Exam guide'], career: ['ক্যারিয়ার', 'Career'], parent: ['অভিভাবকদের জন্য', 'For parents'], tech: ['প্রযুক্তি', 'Technology'], story: ['সাফল্যের গল্প', 'Success story'], other: ['অন্যান্য', 'Other'] };
  const catName = k => (CATN[k] || CATN.other)[lang === 'bn' ? 0 : 1];

  /* ---- webinars: the list (/webinars) and one page for each webinar (/webinar/<name>-<id>) with its thumbnail as the preview picture ---- */
  if (kind === 'webinars' || kind === 'webinar') {
    const WB = require('./webinar');
    const whenOf = w => { const d = new Date(w.start), o = { timeZone: 'Asia/Dhaka' }; try { return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', Object.assign({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, o)) + ', ' + d.toLocaleTimeString(lang === 'bn' ? 'bn-BD' : 'en-US', Object.assign({ hour: 'numeric', minute: '2-digit', hour12: true }, o)) + ' ' + x('(বাংলাদেশ সময়)', '(Bangladesh time)'); } catch (e) { return w.date + ' ' + w.time; } };
    const pic = w => (w.thumb ? ORIGIN + w.thumb : '');
    const home = [x('ওয়েবিনার', 'Webinars'), '/webinars'];
    if (kind === 'webinars') {
      const list = (await WB.publicList()).webinars;
      const body = list.length ? `<ul>${list.map(w => `<li><a href="${w.path}">${esc(w.title)}</a> – ${esc(whenOf(w))}${w.mentorName ? ' – ' + esc(x('মেন্টর: ', 'Mentor: ') + w.mentorName) : ''}${w.desc ? `<br>${esc(shorten(w.desc, 160))}` : ''}</li>`).join('')}</ul>`
        : `<p>${esc(x('এই মুহূর্তে কোনো ওয়েবিনার নেই। নতুন ওয়েবিনার এলে এখানে দেখাবে।', 'No webinar is scheduled right now. New webinars will show here.'))}</p>`;
      return { path: '/webinars', title: x('ফ্রি ওয়েবিনার – মেন্টরদের লাইভ সেশন | ছাত্র.com', 'Free webinars: live sessions with mentors | ছাত্র.com'),
        desc: x('ছাত্র.com-এর মেন্টরদের সাথে ফ্রি লাইভ ওয়েবিনার। ফ্রি রেজিস্ট্রেশন করুন, শুরুর আগে যোগ দেওয়ার লিংক ইমেইলে পাবেন।', 'Free live webinars with Chaatro.com mentors. Register free and get the joining link by e-mail before the start.'),
        html: wrap(`${bc([[home[0], null]])}<h1>${esc(x('ফ্রি ওয়েবিনার', 'Free webinars'))}</h1><p>${esc(x('মেন্টরদের সাথে লাইভ সেশন, সবার জন্য উন্মুক্ত।', 'Live sessions with our mentors, open to everyone.'))}</p>`, body + `<p><a href="/courses">${esc(t('nav_courses'))}</a> · <a href="/mentors">${esc(t('nav_teachers'))}</a></p>`),
        ld: [crumbs([[t('nav_home'), '/'], home]), { '@context': 'https://schema.org', '@type': 'ItemList', name: x('ফ্রি ওয়েবিনার', 'Free webinars'), itemListElement: list.map((w, i) => ({ '@type': 'ListItem', position: i + 1, url: ORIGIN + w.path, name: w.title })) }] };
    }
    const w = await WB.publicOne(param);
    if (!w) return null;
    const img = pic(w), len = s => Array.from(s).length, tail = x(' – ফ্রি ওয়েবিনার', ' – Free webinar');
    const title = [w.title + tail + ' | ' + SITE, w.title + tail, w.title + ' | ' + SITE].find(s => len(s) < 60) || shorten(w.title, 58);
    const desc = shorten((w.desc ? w.desc + ' ' : '') + x('ফ্রি লাইভ ওয়েবিনার', 'Free live webinar') + (w.mentorName ? x(', মেন্টর ', ' with ') + w.mentorName : '') + ', ' + whenOf(w) + '.', 155);
    const state = w.status === 'cancelled' ? x('এই ওয়েবিনারটি বাতিল হয়েছে।', 'This webinar has been cancelled.') : w.over ? x('এই ওয়েবিনারটি শেষ হয়ে গেছে।', 'This webinar is over.') : '';
    const body = `<article>${img ? `<p><img src="${esc(img)}" alt="${esc(w.title + (w.mentorName ? ' – ' + w.mentorName : '') + x(' – ফ্রি ওয়েবিনার, ', ' – free webinar, ') + SITE)}" width="960" height="540"></p>` : ''}
<p><b>${esc(x('কখন', 'When'))}:</b> ${esc(whenOf(w))} · ${w.dur} ${esc(x('মিনিট', 'minutes'))}</p>${w.mentorName ? `<p><b>${esc(x('মেন্টর', 'Mentor'))}:</b> ${esc(w.mentorName)}</p>` : ''}
<p><b>${esc(x('ফি', 'Fee'))}:</b> ${esc(x('ফ্রি', 'Free'))}</p>${w.desc ? `<section><h2>${esc(x('এই ওয়েবিনারে যা থাকছে', 'About this webinar'))}</h2>${paras(w.desc)}</section>` : ''}
${state ? `<p><b>${esc(state)}</b></p>` : `<section><h2>${esc(x('রেজিস্ট্রেশন', 'Register'))}</h2><p>${esc(x('নাম আর ইমেইল ঠিকানা লিখলেই রেজিস্ট্রেশন হয়ে যাবে। শুরুর আগে যোগ দেওয়ার লিংক ইমেইলে পাবেন।', 'Enter your name and e-mail address, and you are registered. The joining link is e-mailed to you before the start.'))}</p></section>`}</article>
<p><a href="/webinars">${esc(x('সব ওয়েবিনার', 'All webinars'))}</a></p>`;
    const event = { '@context': 'https://schema.org', '@type': 'Event', name: w.title, description: plain(w.desc) || undefined, startDate: w.date + 'T' + w.time + ':00+06:00', endDate: new Date(new Date(w.end).getTime() + 6 * 3600000).toISOString().slice(0, 19) + '+06:00',
      eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode', eventStatus: 'https://schema.org/' + (w.status === 'cancelled' ? 'EventCancelled' : 'EventScheduled'),
      location: { '@type': 'VirtualLocation', url: ORIGIN + w.path }, image: img ? [img] : undefined, isAccessibleForFree: true, inLanguage: 'bn',
      organizer: { '@type': 'Organization', name: SITE, url: ORIGIN + '/' }, performer: w.mentorName ? { '@type': 'Person', name: w.mentorName } : undefined,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BDT', url: ORIGIN + w.path, availability: 'https://schema.org/' + (w.status === 'open' && !w.over ? 'InStock' : 'SoldOut'), validFrom: w.start } };
    return { path: w.path, image: img, title, desc,
      html: wrap(`${bc([[home[0], home[1]], [w.title, null]])}<h1>${esc(w.title)}</h1><p>${esc(x('ফ্রি ওয়েবিনার', 'Free webinar'))}${w.mentorName ? ' · ' + esc(w.mentorName) : ''}</p>`, body),
      ld: [crumbs([[t('nav_home'), '/'], home, [w.title, w.path]]), event] };
  }
  if (kind === 'blog') {
    const posts = await loadBlogs();
    const body = posts.length ? `<ul>${posts.map(b => `<li><a href="${blogPath(b)}">${esc(b.title)}</a> – ${esc(catName(b.cat))}${b.date ? ' – ' + esc(b.date) : ''}${b.topic ? `<br>${esc(shorten(b.topic, 160))}` : ''}</li>`).join('')}</ul>` : `<p>${esc(x('এখনও কোনো লেখা প্রকাশিত হয়নি।', 'No posts have been published yet.'))}</p>`;
    return { path: '/blog', title: x('ব্লগ – ছাত্র.com', 'Blog: study tips, admission guides and success stories – ছাত্র.com'), desc: x('ভর্তি প্রস্তুতি, পড়ার কৌশল, পরীক্ষা গাইড ও সাফল্যের গল্প। ছাত্র.com-এর শিক্ষক ও শিক্ষার্থীদের লেখা।', 'Admission preparation, study tips, exam guides and success stories written by the teachers and students of ছাত্র.com.'),
      html: wrap(`${bc([[t('nav_blog'), null]])}<h1>${esc(t('blog_t'))}</h1><p>${esc(t('blog_d'))}</p>`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_blog'), '/blog']])] };
  }
  if (kind === 'post') {
    const posts = await loadBlogs();
    const b = posts.find(y => param === y.id || param.endsWith('-' + y.id));
    if (!b) return null;
    const path = blogPath(b), more = posts.filter(y => y.id !== b.id).slice(0, 3);
    const cover = okImg(b.cover);
    const body = `<article>${cover ? `<img src="${esc(cover)}" alt="${esc(b.title)}" loading="lazy">` : ''}${(b.blocks || []).map(k => `${k.h ? `<h2>${esc(k.h)}</h2>` : ''}${k.sub ? `<h3>${esc(k.sub)}</h3>` : ''}${okImg(k.img) ? `<img src="${esc(okImg(k.img))}" alt="${esc(k.h || b.title)}" loading="lazy">` : ''}${paras(k.p)}`).join('')}</article>
${more.length ? `<section><h2>${esc(t('more_posts'))}</h2><ul>${more.map(y => `<li><a href="${blogPath(y)}">${esc(y.title)}</a></li>`).join('')}</ul></section>` : ''}
<p><a href="/blog">${esc(t('nav_blog'))}</a> · <a href="/courses">${esc(t('nav_courses'))}</a></p>`;
    const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: shorten(b.title, 110), description: shorten(b.topic, 200) || undefined, datePublished: b.date || undefined, dateModified: b.date || undefined, inLanguage: /[\u0980-\u09FF]/.test(b.title) ? 'bn' : 'en',
      author: b.author ? { '@type': 'Person', name: b.author } : { '@type': 'Organization', name: SITE }, publisher: { '@type': 'Organization', name: SITE, logo: { '@type': 'ImageObject', url: ORIGIN + '/img/favicon-512.png' } }, mainEntityOfPage: ORIGIN + path, image: cover || undefined };
    return { path, image: cover, title: shorten(b.title, 58) + ' – ' + SITE, desc: shorten(b.topic || (b.blocks && b.blocks[0] && b.blocks[0].p) || b.title, 155),
      html: wrap(`${bc([[t('nav_blog'), '/blog'], [shorten(b.title, 60), null]])}<h1>${esc(b.title)}</h1><p>${esc([catName(b.cat), b.author, b.date].filter(Boolean).join(' · '))}</p>`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_blog'), '/blog'], [shorten(b.title, 60), path]]), ld] };
  }
  if (kind === 'category') {
    const pg = (v.programs || []).find(p => p.id === param);
    const list = pg ? courses.filter(c => c.program === pg.id) : [];
    if (!pg || !list.length) return null;
    const pn = L(pg), path = progPath(pg.id);
    const mentors = [...new Set(list.map(c => c.teacher))].map(id => tById(id)).filter(Boolean);
    const body = `<section><ul>${list.map(c => { const m = tById(c.teacher); return `<li>${cLink(c)}${m ? ' – ' + esc(L(m.n)) : ''}${c.fromPrice ? ' – ' + esc(x('শুরু ', 'from ')) + taka(c.fromPrice) : ''}</li>`; }).join('')}</ul></section>
<section><h2>${esc(t('nav_teachers'))}</h2><ul>${mentors.map(m => `<li><a href="${C.mentorPath(m)}">${esc(L(m.n))}</a>${L(m.inst) ? ' – ' + esc(L(m.inst)) : ''}</li>`).join('')}</ul></section>
<p><a href="/courses">${esc(t('nav_courses'))}</a></p>`;
    /* /courses/cadet has its own name for search engines */
    const cad = pg.id === 'cadet' && { h: x('ক্যাডেট অ্যাডমিশন অনলাইন কোর্স, এক্স-ক্যাডেট টিচারদের', 'Cadet Admission Online Courses by Ex-Cadet Teachers'), d: x('ক্যাডেট কলেজ ভর্তি পরীক্ষার গণিত, ইংরেজি, বাংলা ও সাধারণ জ্ঞানের লাইভ অনলাইন কোর্স। পড়ান নিজে ক্যাডেট কলেজে পড়া মেন্টররা।', 'Live online cadet college admission courses in Math, English, Bangla and General Knowledge, taught by ex-cadets. See courses and enrol.') };
    if (cad) return { path, title: cad.h + ' – ছাত্র.com', desc: cad.d, html: wrap(`${bc([[t('nav_courses'), '/courses'], [cad.h, null]])}<h1>${esc(cad.h)}</h1><p>${esc(cad.d)}</p>`, body), ld: [crumbs([[t('nav_home'), '/'], [t('nav_courses'), '/courses'], [cad.h, path]])] };
    return { path, title: x(pn + ' কোর্স – ছাত্র.com', pn + ' online courses with the best teachers – ছাত্র.com'), desc: x(pn + '-এর লাইভ অনলাইন কোর্স: সারা বাংলাদেশের সেরা শিক্ষকদের সাথে ১-টু-১ ও গ্রুপ ক্লাস। ' + list.length + 'টি কোর্স।', 'Live online ' + pn + ' courses with the best teachers across Bangladesh: 1-to-1 and group classes. ' + list.length + ' course' + (list.length > 1 ? 's' : '') + '.'),
      html: wrap(`${bc([[t('nav_courses'), '/courses'], [pn, null]])}<h1>${esc(x(pn + ' কোর্স', pn + ' courses'))}</h1>`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_courses'), '/courses'], [pn, path]])] };
  }
  if (kind === 'courses') {
    const groups = {}; courses.forEach(c => { (groups[c.program] = groups[c.program] || []).push(c); });
    const body = Object.keys(groups).map(pid => `<section><h2><a href="/courses/${pid}">${esc(L(prog(pid)) || pid)}</a></h2><ul>${groups[pid].map(c => { const m = tById(c.teacher); return `<li>${cLink(c)}${m ? ' – ' + esc(L(m.n)) : ''}${c.fromPrice ? ' – ' + esc(x('শুরু ', 'from ')) + taka(c.fromPrice) : ''}</li>`; }).join('')}</ul></section>`).join('') || `<p>${esc(x('শীঘ্রই কোর্স আসছে।', 'Courses are coming soon.'))}</p>`;
    return { path: '/courses', title: x('সব কোর্স – ছাত্র.com', 'Online courses with the best teachers in Bangladesh – ছাত্র.com'), desc: x('ক্যাডেট কলেজ, BUET, মেডিকেল, SSC ও HSC-সহ সব কোর্স: সারা বাংলাদেশের সেরা শিক্ষকদের সাথে লাইভ ১-টু-১ ও গ্রুপ ক্লাস।', 'All courses on ছাত্র.com: live 1-to-1 and group classes with the best teachers across Bangladesh for Cadet College, BUET, medical, SSC and HSC.'),
      html: wrap(`${bc([[t('nav_courses'), null]])}<h1>${esc(t('nav_courses'))}</h1><p>${esc(t('courses_d'))}</p>`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_courses'), '/courses']])] };
  }
  if (kind === 'mentors') {
    const cadet = param === 'cadet';
    if (cadet) {
      const list = teachers.filter(m => m.cadet), name = x('ক্যাডেট ভর্তির এক্স-ক্যাডেট মেন্টর', 'Ex-Cadet Mentors for Cadet Admission');
      return { path: '/mentors/cadet', title: name + ' – ছাত্র.com', desc: x('যেসব মেন্টর নিজে ক্যাডেট কলেজে পড়েছেন, তাঁদের প্রোফাইল।', 'Profiles of mentors who studied at a cadet college.'),
        html: wrap(`${bc([[t('nav_teachers'), '/mentors'], [name, null]])}<h1>${esc(name)}</h1>`, `<ul>${list.map(m => `<li><a href="${C.mentorPath(m)}">${esc(L(m.n))}</a>${L(m.inst) ? ' – ' + esc(L(m.inst)) : ''}</li>`).join('')}</ul>`),
        ld: [crumbs([[t('nav_home'), '/'], [t('nav_teachers'), '/mentors'], [name, '/mentors/cadet']])] };
    }
    const body = `<ul>${teachers.map(m => `<li><a href="${C.mentorPath(m)}">${esc(L(m.n))}</a>${L(m.inst) ? ' – ' + esc([L(m.inst), L(m.dept)].filter(Boolean).join(', ')) : ''}</li>`).join('')}</ul>`;
    return { path: '/mentors', title: x('আমাদের শিক্ষক – ছাত্র.com', 'Our teachers – the best mentors across Bangladesh – ছাত্র.com'), desc: x('ছাত্র.com-এর যাচাই করা শিক্ষক ও মেন্টরদের তালিকা। প্রোফাইল দেখে নিজের পছন্দের শিক্ষক বেছে নিন।', 'Meet the verified teachers and mentors on ছাত্র.com. Browse their profiles and choose the right teacher for you.'),
      html: wrap(`${bc([[t('nav_teachers'), null]])}<h1>${esc(t('nav_teachers'))}</h1>`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_teachers'), '/mentors']])] };
  }
  if (kind === 'course') {
    let c = C.find(courses, param);
    if (!c) { const sec = C.find(v.sections || [], param); if (sec && sec.parent) c = courses.find(y => y.id === sec.parent) || null; }
    if (!c) return null;
    const m = tById(c.teacher) || {}, pg = prog(c.program), sb = subj(c.subject);
    const secs = c.secs || [];
    const first = secs[0] || c;
    const same = courses.filter(y => y.id !== c.id && y.teacher === c.teacher).slice(0, 6);
    const topics = (Array.isArray(c.topics) ? c.topics : []).map(y => typeof y === 'string' ? { t: y } : y).filter(y => y && y.t);
    const path = C.coursePath(c), name = L(c.title), about = plain(L(c.short));
    const mentorName = L(m.n);
    const desc = shorten(about || name, 155) || name;
    const body = `<section><h2>${esc(t('about_course'))}</h2><p>${esc(about)}</p></section>
<section><ul>${[[x('প্রোগ্রাম', 'Program'), L(pg)], [x('বিষয়', 'Subject'), L(sb)], [x('শুরু', 'Starts'), first.start || c.start], [t('duration'), c.weeks ? c.weeks + ' ' + t('weeks') : ''], [x('সপ্তাহে ক্লাস', 'Classes per week'), c.cpw]].filter(r => r[1]).map(r => `<li><b>${esc(r[0])}:</b> ${esc(r[1])}</li>`).join('')}${c.fromPrice ? `<li><b>${esc(x('ফি', 'Fee'))}:</b> ${esc(x('শুরু ', 'from '))}${taka(c.fromPrice)}</li>` : ''}</ul></section>
${secs.length ? `<section><h2>${esc(t('batch_sched'))}</h2><ul>${secs.map(sx => `<li>${esc(dayList(sx))}${sx.time ? ' · ' + esc(L(sx.time)) : ''}${sx.start ? ' · ' + esc(x('শুরু ', 'starts ')) + esc(sx.start) : ''}</li>`).join('')}</ul></section>` : ''}
${topics.length ? `<section><h2>${esc(t('content'))}</h2><ol>${topics.map(y => `<li>${esc(y.t)}</li>`).join('')}</ol></section>` : ''}
${m.id ? `<section><h2>${esc(t('about_teacher'))}</h2><p><a href="${C.mentorPath(m)}">${esc(mentorName)}</a>${L(m.inst) ? ' – ' + esc([L(m.inst), L(m.dept)].filter(Boolean).join(', ')) : ''}</p>${L(m.bio) ? `<p>${esc(shorten(L(m.bio), 400))}</p>` : ''}</section>` : ''}
${same.length ? `<section><h2>${esc(x('এই শিক্ষকের আরও কোর্স', 'More courses by this teacher'))}</h2><ul>${same.map(y => `<li>${cLink(y)}</li>`).join('')}</ul></section>` : ''}
<p><a href="/courses">${esc(t('nav_courses'))}</a> · <a href="/mentors">${esc(t('nav_teachers'))}</a> · <a href="/faq">${esc(t('nav_faq'))}</a></p>`;
    const course = { '@context': 'https://schema.org', '@type': 'Course', name, description: about || name, url: ORIGIN + path, inLanguage: c.medium === 'bm' ? 'bn' : lang, provider: { '@type': 'EducationalOrganization', name: SITE, url: ORIGIN + '/' }, educationalLevel: L(pg) || undefined,
      hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'online', startDate: first.start || undefined, instructor: m.id ? { '@type': 'Person', name: mentorName, url: ORIGIN + C.mentorPath(m) } : undefined } };
    if (c.fromPrice) course.offers = { '@type': 'Offer', category: 'Paid', price: String(c.fromPrice), priceCurrency: 'BDT', url: ORIGIN + path, availability: 'https://schema.org/InStock' };
    if (c.reviews > 0 && c.rating > 0) course.aggregateRating = { '@type': 'AggregateRating', ratingValue: String(c.rating), reviewCount: String(c.reviews) };
    return { path, title: shorten(name, 52) + ' – ' + SITE, desc, image: ogImg(c.thumb) || ogImg((first && first.thumb) || ''),
      html: wrap(`${bc([[t('nav_courses'), '/courses'], [name, null]])}<h1>${esc(name)}</h1>${mentorName ? `<p>${esc(x('শিক্ষক: ', 'Teacher: '))}${esc(mentorName)}</p>` : ''}`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_courses'), '/courses'], [name, path]]), course] };
  }
  if (kind === 'mentor') {
    const m = C.find(teachers, param); if (!m) return null;
    const mine = courses.filter(c => c.teacher === m.id);
    const path = C.mentorPath(m), name = L(m.n), w = m.web || {};
    const subs = (m.subs || []).map(id => L(subj(id))).filter(Boolean);
    const rows = (list, h) => list && list.length ? `<section><h2>${esc(h)}</h2><ul>${list.map(r => `<li>${esc([r.t, r.o, r.y].filter(Boolean).join(' – '))}</li>`).join('')}</ul></section>` : '';
    const inst = [L(m.inst), L(m.dept), L(m.yr)].filter(Boolean).join(', ');
    const bio = plain(L(m.bio));
    /* the mentor's picture: a file of ours, a Google account picture, or the picture this site serves for a mentor */
    const pic = ownImg(m.photo) || ((typeof m.photo === 'string' && /^\/api\/public\?(?:tphoto|avatar)=[A-Za-z0-9_.\-]+$/.test(m.photo)) ? ORIGIN + m.photo : '');
    const role = x('মেন্টর', 'Mentor');
    const alt = name + ' – ' + (subs[0] ? subs[0] + ' ' : '') + x('মেন্টর', 'mentor') + ', ' + SITE;
    const photoHtml = pic ? `<p><img src="${esc(pic)}" alt="${esc(alt)}" width="240" height="240"></p>` : '';
    /* the page title: name, the first one or two subjects, the institution, the site; kept under 60 characters by dropping parts */
    const len = v => Array.from(v).length, instT = L(m.inst);
    const mk = (n, withInst, withSite) => name + ' – ' + (n && subs.length ? subs.slice(0, n).join(', ') + ' ' : '') + role + (withInst && instT ? ' (' + instT + ')' : '') + (withSite ? ' | ' + SITE : '');
    /* when everything does not fit, the site name goes before the institution does: a search for "<subject> mentor <university>" needs the institution */
    const title = [mk(2, 1, 1), mk(1, 1, 1), mk(2, 1, 0), mk(1, 1, 0), mk(2, 0, 1), mk(1, 0, 1), mk(2, 0, 0), mk(1, 0, 0), mk(0, 0, 1), mk(0, 0, 0)].find(v => len(v) < 60) || mk(0, 0, 0);
    /* the schools named in the mentor's own education list, each once */
    const schools = [...new Set((w.edu || []).map(r => String((r && r.o) || '').trim()).filter(Boolean))];
    const social = Object.values(w.social || {}).filter(u => typeof u === 'string' && /^https:\/\//.test(u));
    const body = `${photoHtml}${w.tagline ? `<p>${esc(w.tagline)}</p>` : ''}${bio ? `<section><h2>${esc(t('about_teacher'))}</h2><p>${esc(bio)}</p></section>` : ''}
${subs.length ? `<section><h2>${esc(x('বিষয়', 'Subjects'))}</h2><p>${esc(subs.join(', '))}</p></section>` : ''}
${m.exp ? `<p><b>${esc(x('অভিজ্ঞতা', 'Experience'))}:</b> ${m.exp} ${esc(t('yrs_exp'))}</p>` : ''}
${rows(w.edu, x('শিক্ষা', 'Education'))}${rows(w.work, x('কর্মজীবন', 'Work'))}${rows(w.certs, x('সনদ, অর্জন ও পুরস্কার', 'Certificates, Achievements & Awards'))}
${mine.length ? `<section><h2>${esc(t('t_courses'))}</h2><ul>${mine.map(c => `<li>${cLink(c)}${c.free ? ' – ' + esc(x('ফ্রি', 'Free')) : c.fromPrice ? ' – ' + esc(x('শুরু ', 'from ')) + taka(c.fromPrice) : ''}</li>`).join('')}</ul></section>` : ''}
<p><a href="/mentors">${esc(t('nav_teachers'))}</a> · <a href="/courses">${esc(t('nav_courses'))}</a></p>`;
    const person = { '@context': 'https://schema.org', '@type': 'Person', name, url: ORIGIN + path, jobTitle: role, description: bio || undefined,
      worksFor: { '@type': 'Organization', name: SITE, url: ORIGIN + '/' },
      affiliation: L(m.inst) ? { '@type': 'Organization', name: L(m.inst) } : undefined,
      alumniOf: schools.length ? schools.map(o => ({ '@type': 'EducationalOrganization', name: o })) : undefined,
      knowsAbout: subs.length ? subs : undefined, image: pic || undefined, sameAs: social.length ? social : undefined };
    return { path, image: ogImg(m.photo), title, desc: shorten(bio || (name + (inst ? ', ' + inst : '') + '. ' + x('ছাত্র.com-এ লাইভ অনলাইন ক্লাস।', 'Live online classes on ছাত্র.com.')), 155),
      html: wrap(`${bc([[t('nav_teachers'), '/mentors'], [name, null]])}<h1>${esc(name)}</h1>${inst ? `<p>${esc(inst)}</p>` : ''}`, body),
      ld: [crumbs([[t('nav_home'), '/'], [t('nav_teachers'), '/mentors'], [name, path]]), person] };
  }
  return null;
}
/* -> { path, html } | null (not found). The caller redirects when the address is not the canonical one. */
async function renderData(kind, param, lang) {
  const p = await buildData(kind, param, lang || 'en');
  return p ? { path: p.path, html: frame(p, lang || 'en') } : null;
}

/* unknown address: the plain page (the website shows its own "not found" view), kept out of Google */
function notFound() { return shell().replace(/<\/head>/, () => '<meta name="robots" content="noindex">\n</head>'); }

/* /sitemap.xml: every page a search engine may list, English and Bangla, each pair tied together with hreflang.
   The courses, mentors and blog posts come from the database, so a new course, mentor or post shows up here by itself.
   Only pages that really answer 200 are listed (the same lists the pages are built from): a course category with no course is left out.
   If the database cannot be read, the fixed pages are still answered, so the file is always valid. */
async function sitemap() {
  const C = content();
  let courses = [], teachers = [], programs = [], posts = [], full = true;
  try { const v = await catalog().publicView(); courses = v.courses || []; teachers = v.teachers || []; programs = v.programs || []; } catch (e) { full = false; }
  try { posts = (await require('./content').blogs()).filter(b => b && b.id && b.title); } catch (e) { /* no posts listed */ }
  let webs = []; try { webs = (await require('./webinar').publicList()).webinars; } catch (e) { /* no webinars listed */ }
  const fixed = ['/', '/courses', '/mentors', '/blog', '/webinars', '/become-a-mentor', '/cadet-college-admission', '/about', '/how-it-works', '/faq', '/contact'].concat((C.ORDER || []).map(k => '/policies/' + k));
  const items = fixed.map(u => ({ u }));
  const progs = new Set(courses.map(c => c.program));
  programs.filter(pg => pg && progs.has(pg.id) && !pg.hidden).forEach(pg => items.push({ u: '/courses/' + pg.id }));
  if (teachers.some(m => m.cadet)) items.push({ u: '/mentors/cadet' });
  courses.forEach(c => items.push({ u: C.coursePath(c) }));
  teachers.forEach(m => items.push({ u: C.mentorPath(m) }));
  webs.forEach(w => items.push({ u: w.path }));   /* the coming webinars; a finished one leaves the sitemap but its page still answers */
  posts.forEach(b => items.push({ u: '/blog/' + [C.slug({ en: b.title, bn: b.title }), b.id].filter(Boolean).join('-'), d: /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : '' }));
  const seen = new Set(), bn = u => (u === '/' ? '/bn' : '/bn' + u);
  const out = [];
  items.forEach(it => {
    if (!it.u || seen.has(it.u)) return; seen.add(it.u);
    const en = ORIGIN + (it.u === '/' ? '/' : it.u), b = ORIGIN + bn(it.u);
    const alt = '<xhtml:link rel="alternate" hreflang="en" href="' + esc(en) + '"/><xhtml:link rel="alternate" hreflang="bn" href="' + esc(b) + '"/><xhtml:link rel="alternate" hreflang="x-default" href="' + esc(en) + '"/>';
    [en, b].forEach(loc => out.push('<url><loc>' + esc(loc) + '</loc>' + (it.d ? '<lastmod>' + it.d + '</lastmod>' : '') + alt + '</url>'));
  });
  return { xml: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + out.join('\n') + '\n</urlset>\n', full, count: out.length };
}

module.exports = { render, renderData, build, content, notFound, sitemap, FILES };
