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

let CONTENT = null, SHELL = null;
function content() {
  if (CONTENT) return CONTENT;
  const win = {};
  const ctx = vm.createContext({ window: win, console: { log() {}, warn() {}, error() {} }, localStorage: { getItem() { return null; }, setItem() {} }, document: {}, navigator: {} });
  ['js/data.js', 'js/i18n.js', 'js/policies.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f }));
  CONTENT = vm.runInContext('({ I: I, FAQS: FAQS, POLICIES: window.POLICIES || {}, ORDER: window.POLICY_ORDER || Object.keys(window.POLICIES || {}) })', ctx);
  return CONTENT;
}
function shell() { return SHELL || (SHELL = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')); }

const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const jsonLd = o => JSON.stringify(o).replace(/</g, '\\u003c');
const SITE = 'ছাত্র.com';

/* the pages: slug -> how to build it. lang is 'en' or 'bn' (only 'en' is routed for now). */
function build(name, slug, lang) {
  const C = content(), I = C.I[lang] || C.I.en, L = o => (o && (o[lang] || o.en)) || '';
  const t = k => I[k] || '';
  const bn = lang === 'bn', x = (b, e) => bn ? b : e;
  const crumb = [[t('nav_home'), '/']];
  let path_, title, desc, h1, lead, body = '', extra = [];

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
  } else if (name === 'contact') {
    path_ = '/contact'; h1 = t('nav_contact'); lead = t('ct_d');
    title = x('যোগাযোগ – ছাত্র.com', 'Contact – ছাত্র.com (Chaatro)');
    desc = x('প্রশ্ন বা সহায়তার জন্য ছাত্র.com-এর টিমকে লিখুন। ইমেইল, ফোন ও ঠিকানা এখানে।', 'Write to the ছাত্র.com team for questions or help. Email, phone and address are here.');
    body = `<section><ul><li><b>${esc(t('ct_email'))}:</b> <a href="mailto:hello@chaatro.com">hello@chaatro.com</a></li>
<li><b>${esc(x('ফোন', 'Phone'))}:</b> <a href="tel:+8801617630645">+880 1617-630645</a></li>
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
  } else return null;

  crumb.push([h1, ORIGIN.replace(/\/$/, '') + path_]);
  const links = [['/about', t('nav_about')], ['/how-it-works', t('nav_how')], ['/faq', t('nav_faq')], ['/contact', t('nav_contact')]]
    .concat(C.ORDER.map(s => ['/policies/' + s, L(C.POLICIES[s].title)]));
  const nav = `<nav aria-label="${esc(x('আরও পেজ', 'More pages'))}"><ul>${links.map(l => `<li><a href="${l[0]}">${esc(l[1])}</a></li>`).join('')}</ul></nav>`;
  const crumbsHtml = `<nav aria-label="breadcrumb"><a href="/">${esc(t('nav_home'))}</a> / <span>${esc(h1)}</span></nav>`;
  const html = `<div class="phead"><div class="wrap">${crumbsHtml}<h1>${esc(h1)}</h1>${lead ? `<p>${esc(lead)}</p>` : ''}</div></div><section class="sec"><div class="wrap prose">${body}${nav}</div></section>`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumb.filter(c => c[1] !== null).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1].indexOf('http') === 0 ? c[1] : ORIGIN + c[1] })) }].concat(extra);
  return { path: path_, title, desc, html, ld };
}

/* the full page: index.html with this page's head tags and text */
function render(name, slug, lang) {
  const p = build(name, slug, lang || 'en');
  if (!p) return null;
  const url = ORIGIN + p.path;
  let h = shell();
  const set = (re, to) => { h = h.replace(re, () => to); };
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`);
  set(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(p.desc)}">`);
  set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(p.title)}">`);
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(p.desc)}">`);
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`);
  set(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(p.title)}">`);
  set(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(p.desc)}">`);
  set(/<\/head>/, p.ld.map(o => `<script type="application/ld+json">${jsonLd(o)}</script>\n`).join('') + '</head>');
  set(/<main id="app"><\/main>/, `<main id="app">${p.html}</main>`);
  return h;
}

/* unknown address: the plain page (the website shows its own "not found" view), kept out of Google */
function notFound() { return shell().replace(/<\/head>/, () => '<meta name="robots" content="noindex">\n</head>'); }

module.exports = { render, build, content, notFound };
