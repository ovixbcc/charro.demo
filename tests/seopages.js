/* Search-engine pages: /about /faq /contact /how-it-works /policies/<name>.
   Part 1 (no browser): the real api/public.js handler returns a full page with its own title, canonical address,
   structured data and the real text in the first HTML; an unknown policy is a 404 kept out of Google; a failure
   sends the visitor to the old #-address.
   Part 2 (real browser): the pages open from their clean address, the site takes over, links change page without a
   reload, the back button works, and the old #about / #policy-terms links still work.
   node tests/seopages.js */
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

const call = (query) => new Promise(resolve => {
  const h = require('../api/public');
  const res = { _h: {}, statusCode: 200, setHeader(k, v) { this._h[k.toLowerCase()] = v; }, status(c) { this.statusCode = c; return this; }, send(b) { resolve({ code: this.statusCode, h: this._h, body: String(b) }); }, json(b) { resolve({ code: this.statusCode, h: this._h, body: JSON.stringify(b) }); }, end(b) { resolve({ code: this.statusCode, h: this._h, body: String(b || '') }); }, writeHead(c, hh) { this.statusCode = c; Object.keys(hh || {}).forEach(k => { this._h[k.toLowerCase()] = hh[k]; }); } };
  Promise.resolve(h({ method: 'GET', query }, res));
});

(async () => {
  /* ---- part 1: the server pages ---- */
  const P = require('../server/pages'), C = P.content();
  const pages = [['about', '', '/about'], ['faq', '', '/faq'], ['contact', '', '/contact'], ['how-it-works', '', '/how-it-works'], ['cadet-college-admission', '', '/cadet-college-admission']].concat(C.ORDER.map(s => ['policy', s, '/policies/' + s]));
  for (const [name, slug, p] of pages) {
    const r = await call({ page: name, slug });
    ok(r.code === 200, p + ' is 200, got ' + r.code);
    ok(/text\/html/.test(r.h['content-type'] || ''), p + ' is html');
    ok(r.body.includes('<link rel="canonical" href="https://www.chaatro.com' + p + '">'), p + ' canonical');
    ok(/<title>[^<]{8,}<\/title>/.test(r.body) && !/<title>ছাত্র\.com \(Chaatro\) – Best Teachers/.test(r.body), p + ' has its own title');
    ok(/<meta name="description" content="[^"]{30,}">/.test(r.body), p + ' has a description');
    ok(/<main id="app"><div class="phead">[\s\S]*<h1>[^<]+<\/h1>/.test(r.body), p + ' has its h1 in the first HTML');
    ok(/<base href="\/">/.test(r.body), p + ' keeps relative files working (base)');
    ok(!/name="robots"/.test(r.body), p + ' is not marked noindex');
    const ld = [...r.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => { try { return JSON.parse(m[1]); } catch (e) { return null; } });
    ok(ld.every(Boolean), p + ' structured data is valid JSON');
    ok(ld.some(o => o && o['@type'] === 'BreadcrumbList'), p + ' has breadcrumbs');
    ok(!/<script>\s*alert|onerror=/i.test(r.body), p + ' has no injected script');
  }
  const faq = await call({ page: 'faq' });
  ok(/"@type":"FAQPage"/.test(faq.body) && (faq.body.match(/"@type":"Question"/g) || []).length === C.FAQS.length, 'faq lists every question in FAQPage');
  const bad = await call({ page: 'policy', slug: 'nope' });
  ok(bad.code === 404 && /name="robots" content="noindex"/.test(bad.body), 'unknown policy is a 404 kept out of Google');
  const inj = await call({ page: 'policy', slug: '"><script>alert(1)</script>' });
  ok(inj.code === 404 && !/alert\(1\)/.test(inj.body), 'a hostile address cannot inject anything');
  const bn = await call({ page: 'about', lang: 'bn' });
  ok(/<h1>আমাদের কথা<\/h1>/.test(bn.body), 'Bangla text is ready for /bn/ later');
  /* a failure never shows an error: the visitor is sent to the old address */
  const pg = require('../server/pages'), keep = pg.render; pg.render = () => { throw new Error('boom'); };
  const fb = await call({ page: 'about' });
  pg.render = keep;
  ok(fb.code === 302 && fb.h.location === '/#about', 'a failure falls back to the old #about address');
  /* the other things this endpoint does are untouched */
  const rv = await call({});
  ok(rv.code === 200, 'the normal /api/public call still answers');


  /* ---- catalog pages (courses and mentors), with a small made-up catalog ---- */
  const tid = '11111111-2222-4333-8444-555555555555';
  const mk = (i, o) => Object.assign({ id: 'c' + i, teacher: tid, state: 'live', subject: 'math', program: 'ssc', kind: 'regular', medium: 'em', formats: ['group'], base: 3000, months: 3, cpw: 2, weeks: 12, start: '2027-01-10', seats: 7, days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' },
    title: { bn: 'এসএসসি গণিত ' + i, en: 'SSC Math Course ' + i }, short: { bn: 'বিবরণ', en: 'A full SSC maths course with live classes, weekly tests and doubt solving.' }, rating: 4.6, reviews: 3, enrolled: 7, topics: ['Algebra', 'Geometry'], thumb: '' }, o || {});
  const MC = [mk(1, { secs: [{ id: 'c1', no: 1, days: ['sat', 'mon'], time: { bn: '৭টা', en: '7:00 PM' }, start: '2027-01-10', cap: 7, left: 5, full: false }], fromPrice: 2650 }), mk(2, { id: 'c2-1on1', formats: ['one'], fromPrice: 7500, title: { bn: 'এসএসসি গণিত ১-টু-১', en: 'SSC Math 1-to-1' } })];
  const MT = [{ id: tid, n: { bn: 'মাহমুদুল হাসান', en: 'Mahmudul Hasan' }, inst: { bn: 'ঢাকা বিশ্ববিদ্যালয়', en: 'University of Dhaka' }, inst2: { bn: '', en: '' }, dept: { bn: 'হিসাববিজ্ঞান', en: 'Accounting' }, yr: { bn: '', en: '' }, subs: ['math'], exp: 4, bio: { bn: 'পরিচিতি', en: 'Mahmudul teaches SSC maths and has helped many students.' }, rating: 4.6, reviews: 3, stu: 14, badges: { id: true, pay: true, doc: true }, color: '#8C52FF', video: '', web: { tagline: 'Maths made easy', edu: [{ t: 'BBA', o: 'Dhaka University', y: '2022', d: '' }], work: [], teach: [], certs: [], co: [], interests: [], hobbies: [], special: [], social: {} }, photo: '' }];
  const CAT = { courses: MC, sections: [mk(1, { id: 'c1_s2', parent: 'c1', secNo: 2 })], teachers: MT, bundles: [], programs: [{ id: 'ssc', bn: 'এসএসসি', en: 'SSC' }], ctypes: [], subjects: [{ id: 'math', bn: 'গণিত', en: 'Math' }] };
  const K = require('../server/catalog'); K.publicView = async () => CAT;
  const cp = (await call({ page: 'course', slug: 'ssc-math-course-1-c1' }));
  ok(cp.code === 200 && /<h1>SSC Math Course 1<\/h1>/.test(cp.body), 'a course page opens with its h1');
  ok(/rel="canonical" href="https:\/\/www\.chaatro\.com\/course\/ssc-math-course-1-c1"/.test(cp.body), 'course canonical');
  const cld = [...cp.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  const cj = cld.find(o => o['@type'] === 'Course');
  ok(cj && cj.offers && cj.offers.price === '2650' && cj.offers.priceCurrency === 'BDT', 'Course structured data has the price');
  ok(cj && cj.aggregateRating && cj.aggregateRating.reviewCount === '3', 'Course structured data has the rating');
  ok(cj && cj.hasCourseInstance.instructor.name === 'Mahmudul Hasan', 'Course names its instructor');
  ok(/href="\/mentor\/mahmudul-hasan-1111/.test(cp.body), 'the course links to its mentor');
  ok(/Algebra/.test(cp.body) && /Sat/.test(cp.body), 'the course lists its content and days');
  const wrong = await call({ page: 'course', slug: 'old-name-c1' });
  ok(wrong.code === 301 && wrong.h.location === '/course/ssc-math-course-1-c1', 'an old name is sent on to the right address');
  const sec = await call({ page: 'course', slug: 'whatever-c1_s2' });
  ok(sec.code === 301 && sec.h.location === '/course/ssc-math-course-1-c1', 'a section address goes to its course');
  const one = await call({ page: 'course', slug: 'ssc-math-1-to-1-c2-1on1' });
  ok(one.code === 200, 'a course whose id has a dash works');
  const nf = await call({ page: 'course', slug: 'nothing-zz9' });
  ok(nf.code === 404 && /noindex/.test(nf.body), 'unknown course is a 404 kept out of Google');
  const mp = await call({ page: 'mentor', slug: 'mahmudul-hasan-' + tid });
  ok(mp.code === 200 && /<h1>Mahmudul Hasan<\/h1>/.test(mp.body) && /href="\/course\/ssc-math-course-1-c1"/.test(mp.body), 'a mentor page lists the mentor and their courses');
  const pj = [...mp.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(o => o['@type'] === 'Person');
  ok(pj && pj.name === 'Mahmudul Hasan' && !/phone|email|district/i.test(JSON.stringify(pj)), 'Person data, nothing private');
  /* ---- mentor page: title, picture, Person data ---- */
  {
    const person = b => [...b.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(o => o['@type'] === 'Person');
    const titleOf = b => (b.match(/<title>([\s\S]*?)<\/title>/) || [])[1].replace(/&amp;/g, '&');
    const mainOf = b => (b.match(/<main id="app">([\s\S]*?)<\/main>/) || [])[1] || '';
    const slug = 'mahmudul-hasan-' + tid, keep = JSON.stringify(MT[0]);
    ok(titleOf(mp.body) === 'Mahmudul Hasan – Math Mentor (University of Dhaka)', 'mentor title: name, subject, institution (62 characters with the site name, so the site name is left out): ' + titleOf(mp.body));
    ok(Array.from(titleOf(mp.body)).length < 60, 'mentor title is under 60 characters');
    ok(!/<img/.test(mainOf(mp.body)) && pj.image === undefined, 'a mentor with no picture gets no picture tag and no image in the data');
    ok(pj.jobTitle === 'Mentor' && pj.worksFor && pj.worksFor['@type'] === 'Organization' && pj.worksFor.name === 'ছাত্র.com', 'Person: jobTitle Mentor, worksFor ছাত্র.com');
    ok(Array.isArray(pj.alumniOf) && pj.alumniOf.length === 1 && pj.alumniOf[0].name === 'Dhaka University' && pj.alumniOf[0]['@type'] === 'EducationalOrganization', 'Person: alumniOf from the education list');
    ok(pj.sameAs === undefined, 'Person: no sameAs when no social link is filled in');
    const bnp = await call({ page: 'mentor', slug, lang: 'bn' });
    ok(titleOf(bnp.body) === 'মাহমুদুল হাসান – গণিত মেন্টর (ঢাকা বিশ্ববিদ্যালয়)' && Array.from(titleOf(bnp.body)).length < 60, 'Bangla mentor title: ' + titleOf(bnp.body));
    ok(person(bnp.body).jobTitle === 'মেন্টর' && !/শিক্ষক|Teacher/.test(titleOf(bnp.body) + titleOf(mp.body)), 'the mentor page title never says Teacher');
    /* a picture this site serves, two subjects, social links, a repeated school */
    CAT.subjects.push({ id: 'phy', bn: 'পদার্থবিজ্ঞান', en: 'Physics' }, { id: 'chem', bn: 'রসায়ন', en: 'Chemistry' });
    Object.assign(MT[0], { photo: '/api/public?tphoto=' + tid, subs: ['math', 'phy', 'chem'] });
    MT[0].web.social = { facebook: 'https://www.facebook.com/mahmudul', linkedin: 'https://www.linkedin.com/in/mahmudul', youtube: 'javascript:alert(1)' };
    MT[0].web.edu = [{ t: 'BBA', o: 'Dhaka University', y: '2022' }, { t: 'MBA', o: 'Dhaka University', y: '2024' }, { t: 'HSC', o: 'Notre Dame College', y: '2017' }, { t: 'Short course', o: '', y: '' }];
    const p2 = await call({ page: 'mentor', slug }), j2 = person(p2.body), m2 = mainOf(p2.body);
    const img = (m2.match(/<img [^>]*>/) || [''])[0];
    ok(/src="https:\/\/www\.chaatro\.com\/api\/public\?tphoto=/.test(img), 'the mentor picture is inside <main>: ' + img);
    ok(/alt="Mahmudul Hasan – Math mentor, ছাত্র\.com"/.test(img), 'picture alt text: name, main subject, site: ' + img);
    ok(j2.image === 'https://www.chaatro.com/api/public?tphoto=' + tid, 'Person: image is the same picture');
    ok(titleOf(p2.body) === 'Mahmudul Hasan – Math, Physics Mentor (University of Dhaka)' && Array.from(titleOf(p2.body)).length < 60, 'the first two subjects only, never the third: ' + titleOf(p2.body));
    ok(JSON.stringify(j2.sameAs) === JSON.stringify(['https://www.facebook.com/mahmudul', 'https://www.linkedin.com/in/mahmudul']), 'Person: sameAs holds the real https social links only: ' + JSON.stringify(j2.sameAs));
    ok(j2.alumniOf.map(o => o.name).join('|') === 'Dhaka University|Notre Dame College', 'Person: each school once, rows with no school left out');
    const bn2 = await call({ page: 'mentor', slug, lang: 'bn' });
    ok(/alt="মাহমুদুল হাসান – গণিত মেন্টর, ছাত্র\.com"/.test(mainOf(bn2.body)), 'Bangla picture alt text');
    /* short institution: both subjects fit */
    MT[0].inst = { bn: 'বুয়েট', en: 'BUET' };
    ok(titleOf((await call({ page: 'mentor', slug })).body) === 'Mahmudul Hasan – Math, Physics Mentor (BUET) | ছাত্র.com', 'two subjects when they fit');
    /* a very long institution is dropped, then the subjects, and the title still stays under 60 */
    MT[0].inst = { bn: 'x', en: 'Bangabandhu Sheikh Mujibur Rahman Science and Technology University' };
    const t3 = titleOf((await call({ page: 'mentor', slug })).body);
    ok(t3 === 'Mahmudul Hasan – Math, Physics Mentor | ছাত্র.com' && Array.from(t3).length < 60, 'a long institution is left out: ' + t3);
    /* seen on the live site: name + subject + site name is 61 characters; the subject must stay and the site name go */
    MT[0].n = { bn: 'x', en: 'Sabuj K Mandal (Ovi)' }; CAT.subjects.push({ id: 'bm', bn: 'ব্যবসা ব্যবস্থাপনা', en: 'Business Management' }); MT[0].subs = ['bm'];
    const t3b = titleOf((await call({ page: 'mentor', slug: 'sabuj-k-mandal-ovi-' + tid })).body);
    ok(t3b === 'Sabuj K Mandal (Ovi) – Business Management Mentor', 'the subject is kept when only the site name does not fit: ' + t3b);
    MT[0].subs = ['math', 'phy', 'chem'];
    MT[0].n = { bn: 'x', en: 'Mohammad Abdullah Al Mahmudul Hasan Chowdhury Khan' };
    const t4 = titleOf((await call({ page: 'mentor', slug: 'mohammad-abdullah-al-mahmudul-hasan-chowdhury-khan-' + tid })).body);
    ok(Array.from(t4).length < 60 && /Mentor/.test(t4) && !/Math/.test(t4), 'a very long name keeps only "Mentor" and the site: ' + t4);
    MT[0].subs = []; MT[0].n = { bn: 'মাহমুদুল হাসান', en: 'Mahmudul Hasan' }; MT[0].inst = { bn: '', en: '' };
    const p5 = await call({ page: 'mentor', slug });
    ok(titleOf(p5.body) === 'Mahmudul Hasan – Mentor | ছাত্র.com' && /alt="Mahmudul Hasan – mentor, ছাত্র\.com"/.test(mainOf(p5.body)), 'no subject and no institution: a plain title and alt text: ' + titleOf(p5.body) + ' / ' + (mainOf(p5.body).match(/<img [^>]*>/) || [''])[0] + ' / ' + p5.code);
    MT[0].photo = 'https://evil.example.com/x.jpg';
    const p6 = await call({ page: 'mentor', slug });
    ok(!/<img/.test(mainOf(p6.body)) && person(p6.body).image === undefined, 'a picture from an unknown address is never published');
    Object.keys(MT[0]).forEach(k => delete MT[0][k]); Object.assign(MT[0], JSON.parse(keep)); CAT.subjects.length = 1;
  }
  const ml = await call({ page: 'mentors' }), cl = await call({ page: 'courses' });
  ok(ml.code === 200 && /href="\/mentor\//.test(ml.body) && cl.code === 200 && /href="\/course\/ssc-math-course-1-c1"/.test(cl.body), 'the lists link to every page');

  /* ---- blog and program pages ---- */
  const BL = [{ id: 'brabc12', date: '2026-11-20', title: 'Five habits of students who score well', topic: 'Small daily habits that raise maths scores before admission tests.', cat: 'study', cover: 'https://example.com/c.jpg', author: 'Mahmudul Hasan', by: 't', tid: tid, blocks: [{ h: 'Why habits win', sub: 'Consistency', p: 'Twenty focused minutes a day beats a long session.\n\nSecond paragraph here.', img: '' }, { h: 'Next', sub: '', p: 'Practise **daily**.', img: 'data:image/png;base64,AAAA' }] }, { id: 'brxyz99', date: '2026-11-10', title: 'এসএসসি পরীক্ষার প্রস্তুতি', topic: 'বাংলা বিবরণ', cat: 'exam', cover: '', author: '', by: 'a', tid: '', blocks: [{ h: '', sub: '', p: 'লেখা', img: '' }] }];
  const CN = require('../server/content'); CN.blogs = async () => BL;
  const bl = await call({ page: 'blog' });
  ok(bl.code === 200 && /href="\/blog\/five-habits-of-students-who-score-well-brabc12"/.test(bl.body) && /<h1>[^<]*Blog<\/h1>/.test(bl.body), 'the blog list links each post');
  ok(/href="\/blog\/[a-z0-9-]+-brxyz99"/.test(bl.body), 'a Bangla post gets an English-letter address');
  const bp = await call({ page: 'post', slug: 'five-habits-of-students-who-score-well-brabc12' });
  ok(bp.code === 200 && /<h1>Five habits of students who score well<\/h1>/.test(bp.body) && /<h2>Why habits win<\/h2>/.test(bp.body) && /Second paragraph here/.test(bp.body), 'a blog post has its title, headings and text');
  ok(!/data:image/.test(bp.body) && !/\*\*/.test(bp.body), 'no heavy inline picture and no markdown marks in the page');
  const bj = [...bp.body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(o => o['@type'] === 'BlogPosting');
  ok(bj && bj.headline && bj.datePublished === '2026-11-20' && bj.author.name === 'Mahmudul Hasan', 'BlogPosting structured data');
  const bw = await call({ page: 'post', slug: 'old-title-brabc12' });
  ok(bw.code === 301 && bw.h.location === '/blog/five-habits-of-students-who-score-well-brabc12', 'an old post name is sent on');
  ok((await call({ page: 'post', slug: 'nope-zz' })).code === 404, 'unknown post is a 404');
  const cat = await call({ page: 'category', slug: 'ssc' });
  ok(cat.code === 200 && /<h1>SSC courses<\/h1>/.test(cat.body) && /href="\/course\/ssc-math-course-1-c1"/.test(cat.body) && /rel="canonical" href="https:\/\/www\.chaatro\.com\/courses\/ssc"/.test(cat.body), 'a program page lists its courses');
  ok((await call({ page: 'category', slug: 'nothing' })).code === 404, 'unknown program is a 404');
  ok(/href="\/courses\/ssc"/.test(cl.body), 'the course list links to each program');

  /* ---- Bangla pages (/bn/...) and language links ---- */
  const ba = await call({ page: 'about', lang: 'bn' });
  ok(/rel="canonical" href="https:\/\/www\.chaatro\.com\/bn\/about"/.test(ba.body) && /<html lang="bn">/.test(ba.body) && /<h1>আমাদের কথা<\/h1>/.test(ba.body), 'the Bangla About page: canonical /bn/about, lang bn, Bangla h1');
  const hl = [...ba.body.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m[1] + '=' + m[2]);
  ok(hl.length === 3 && hl.includes('en=https://www.chaatro.com/about') && hl.includes('bn=https://www.chaatro.com/bn/about') && hl.includes('x-default=https://www.chaatro.com/about'), 'hreflang en / bn / x-default on the Bangla page: ' + hl.join(' '));
  const ea = await call({ page: 'about' });
  const hle = [...ea.body.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map(m => m[1] + '=' + m[2]);
  ok(hle.length === 3 && hle.includes('bn=https://www.chaatro.com/bn/about') && /<html lang="en">/.test(ea.body), 'hreflang on the English page too');
  const mainBn = (ba.body.match(/<main id="app">[\s\S]*<\/main>/) || [''])[0];
  ok(!/href="\/(?!bn)/.test(mainBn) && /href="\/bn\/faq"/.test(mainBn), 'every link on a Bangla page stays Bangla');
  ok(!/"https:\/\/www\.chaatro\.com\/(about|faq)"/.test(ba.body.replace(/<link[^>]*>/g, '')), 'structured data on a Bangla page points to Bangla addresses');
  const bh = await call({ page: 'home', lang: 'bn' });
  ok(bh.code === 200 && /rel="canonical" href="https:\/\/www\.chaatro\.com\/bn">/.test(bh.body) && /<title>[^<]*সেরা শিক্ষক/.test(bh.body) && /<html lang="bn">/.test(bh.body), 'the Bangla home page (/bn)');
  const bcp = await call({ page: 'course', slug: 'ssc-math-course-1-c1', lang: 'bn' });
  ok(bcp.code === 200 && /<h1>এসএসসি গণিত 1<\/h1>/.test(bcp.body) && /canonical" href="https:\/\/www\.chaatro\.com\/bn\/course\/ssc-math-course-1-c1"/.test(bcp.body), 'a Bangla course page uses the Bangla title and the same name-id');
  const bold = await call({ page: 'course', slug: 'old-c1', lang: 'bn' });
  ok(bold.code === 301 && bold.h.location === '/bn/course/ssc-math-course-1-c1', 'an old name on a Bangla page goes to the Bangla address');
  const hcp = await call({ page: 'course', slug: 'ssc-math-course-1-c1' });
  ok(/hreflang="bn" href="https:\/\/www\.chaatro\.com\/bn\/course\/ssc-math-course-1-c1"/.test(hcp.body), 'the English course page points to its Bangla twin');
  ok(/hreflang="bn" href="https:\/\/www\.chaatro\.com\/bn"/.test(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')), 'the home page (index.html) points to /bn');
  K.publicView = async () => { throw new Error('db down'); };
  const down = await call({ page: 'course', slug: 'x-c1' });
  ok(down.code === 302 && /^\/#course-/.test(down.h.location), 'if the database is down the visitor is sent to the old address');
  K.publicView = async () => CAT;

  /* ---- /sitemap.xml: built from the database, English + Bangla, only pages that answer 200 ---- */
  const sm = await call({ page: 'sitemap' });
  const locs = [...String(sm.body).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  ok(sm.code === 200 && /application\/xml/.test(sm.h['content-type']) && /^<\?xml/.test(sm.body) && /<urlset[^>]+sitemap\/0\.9/.test(sm.body), 'the sitemap is valid XML with the sitemap namespace');
  ok(locs.includes('https://www.chaatro.com/') && locs.includes('https://www.chaatro.com/bn') && locs.includes('https://www.chaatro.com/about') && locs.includes('https://www.chaatro.com/bn/about'), 'it lists the home page and the fixed pages in English and Bangla');
  ok(locs.includes('https://www.chaatro.com/course/ssc-math-course-1-c1') && locs.includes('https://www.chaatro.com/bn/course/ssc-math-course-1-c1'), 'it lists every course (both languages) from the database');
  ok(locs.some(u => /\/mentor\//.test(u)) && locs.includes('https://www.chaatro.com/courses/ssc') && !locs.some(u => /\/courses\/hsc/.test(u)), 'it lists mentors and a course category only if it has a course');
  ok(locs.some(u => /\/blog\/.+-brabc12$/.test(u)) && /<lastmod>2026-11-20<\/lastmod>/.test(sm.body), 'it lists published blog posts with their date');
  ok(locs.length === new Set(locs).size, 'no address is listed twice');
  ok(!locs.some(u => /#|\/api\/|login|checkout|portal|eps/.test(u)), 'no portal, login, payment or API address is listed');
  ok(/hreflang="bn" href="https:\/\/www\.chaatro\.com\/bn\/about"/.test(sm.body) && /hreflang="x-default"/.test(sm.body), 'each address carries its hreflang twins');
  ok(/s-maxage=3600/.test(sm.h['cache-control']), 'it is cached for an hour');
  K.publicView = async () => { throw new Error('db down'); };
  const sm2 = await call({ page: 'sitemap' });
  ok(sm2.code === 200 && /\/about</.test(sm2.body) && !/\/course\//.test(sm2.body) && /s-maxage=60/.test(sm2.h['cache-control']), 'with the database down the fixed pages are still answered (short cache)');
  K.publicView = async () => CAT;
  const vjs = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const smr = vjs.rewrites.filter(r => r.source === '/sitemap.xml');
  ok(smr.length === 1 && smr[0].destination === '/api/public?page=sitemap' && /staging/.test(JSON.stringify(smr[0].has)), 'only the live address serves /sitemap.xml (staging has none)');

  /* ---- vercel.json: the rewrites exist and nothing else was weakened ---- */
  const vj = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
  const has = (s, d) => vj.rewrites.some(r => r.source === s && r.destination === d);
  ok(has('/about', '/api/public?page=about') && has('/faq', '/api/public?page=faq') && has('/contact', '/api/public?page=contact') && has('/how-it-works', '/api/public?page=how-it-works') && has('/policies/:slug', '/api/public?page=policy&slug=:slug'), 'vercel.json rewrites the five addresses');
  ok(vj.trailingSlash === false, 'an address with a trailing slash goes to the one without');
  ok(has('/bn', '/api/public?page=home&lang=bn') && has('/bn/about', '/api/public?page=about&lang=bn') && has('/bn/course/:slug', '/api/public?page=course&slug=:slug&lang=bn') && has('/bn/policies/:slug', '/api/public?page=policy&slug=:slug&lang=bn') && has('/bn/blog/:slug', '/api/public?page=post&slug=:slug&lang=bn') && has('/bn/courses/:slug', '/api/public?page=category&slug=:slug&lang=bn'), 'vercel.json rewrites the Bangla addresses');
  ok(has('/blog', '/api/public?page=blog') && has('/blog/:slug', '/api/public?page=post&slug=:slug') && has('/courses/:slug', '/api/public?page=category&slug=:slug'), 'vercel.json rewrites blog and program addresses');
  ok(has('/courses', '/api/public?page=courses') && has('/mentors', '/api/public?page=mentors') && has('/course/:slug', '/api/public?page=course&slug=:slug') && has('/mentor/:slug', '/api/public?page=mentor&slug=:slug'), 'vercel.json rewrites the catalog addresses');
  ok(vj.headers.some(h => h.source === '/api/(.*)'), 'the /api noindex header is still there');
  ok(vj.headers.some(h => (h.has || []).some(x => /staging/.test(x.value))), 'staging stays noindex');
  ok(vj.functions['api/public.js'] && /index\.html/.test(vj.functions['api/public.js'].includeFiles), 'the function ships the files it reads');

  /* ---- part 2: the real browser ---- */
  const { chromium } = require('playwright');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml' };
  const REW = { '/blog': { page: 'blog' }, '/courses': { page: 'courses' }, '/mentors': { page: 'mentors' }, '/about': { page: 'about' }, '/faq': { page: 'faq' }, '/contact': { page: 'contact' }, '/how-it-works': { page: 'how-it-works' } };
  const srv = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'); let p = decodeURIComponent(u.pathname);
    if (p.startsWith('/api/')) { r.setHeader('content-type', 'application/json'); return r.end(JSON.stringify(p === '/api/catalog' ? Object.assign({ ok: true }, CAT) : p === '/api/public' ? (u.searchParams.has('blogs') ? { ok: true, blogs: BL } : { ok: true, site: [], holidays: [] }) : { ok: true })); }
    let bnq = ''; if (/^\/bn(\/|$)/.test(p)) { bnq = 'bn'; p = p.replace(/^\/bn/, '') || '/bn'; }
    if (bnq && p === '/bn') { const x = await call({ page: 'home', lang: 'bn' }); r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(x.body); }
    const m = p.match(/^\/policies\/([a-z0-9-]+)$/);
    const mc0 = p.match(/^\/(course|mentor|blog|courses)\/([A-Za-z0-9_-]+)$/), mc = mc0 && { 1: 0 } && { 1: ({ course: 'course', mentor: 'mentor', blog: 'post', courses: 'category' })[mc0[1]], 2: mc0[2] };
    const qq = REW[p] || (m ? { page: 'policy', slug: m[1] } : mc ? { page: mc[1], slug: mc[2] } : null);
    if (qq && bnq) qq.lang = 'bn';
    if (qq) { const x = await call(qq); r.writeHead(x.code, Object.assign({ 'content-type': 'text/html; charset=utf-8' }, x.h.location ? { location: x.h.location } : {})); return r.end(x.body); }
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('nf'); }
    r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--no-sandbox'] });
  const ctx = await br.newContext({ viewport: { width: 1200, height: 800 } });
  await ctx.route('**/*', rt => { const u = new URL(rt.request().url()); if (u.hostname !== '127.0.0.1') return rt.abort(); return rt.continue(); });
  const pgx = await ctx.newPage(); const errs = []; pgx.on('pageerror', e => errs.push(e.message));
  const h1 = () => pgx.evaluate(() => (document.querySelector('#app h1') || {}).textContent || '');
  const wait = ms => pgx.waitForTimeout(ms);
  const loadsBefore = () => pgx.evaluate(() => (window.__mark = (window.__mark || 0) + 1));

  /* a page opened straight from its clean address */
  await pgx.goto(base + '/about'); await wait(1200);
  ok(/About us/.test(await h1()), '/about opens with the About page');
  ok(await pgx.evaluate(() => !!document.querySelector('#hd .logo, #hd a')), 'the site header appears on /about');
  ok(await pgx.evaluate(() => !!document.querySelector('#ft a[href="/faq"]')), 'the footer links to /faq as a real address');
  ok(await pgx.evaluate(() => /^https:\/\/.*\.(png|jpg|webp)|^\/?img\//.test((document.querySelector('#hd img') || { getAttribute: () => 'img/x' }).getAttribute('src') || 'img/x')), 'header picture path resolves');
  const imgOk = await pgx.evaluate(() => [...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.src).length);
  ok(imgOk === 0, 'no broken pictures on /about (base works)');
  /* click to another clean page: no reload, address changes */
  await pgx.evaluate(() => { window.__same = 'yes'; });
  await pgx.click('#ft a[href="/faq"]'); await wait(700);
  ok(pgx.url() === base + '/faq', 'clicking FAQ changes the address to /faq: ' + pgx.url());
  ok(/FAQ/.test(await h1()), 'the FAQ page shows');
  ok(await pgx.evaluate(() => window.__same === 'yes'), 'the click did not reload the page');
  /* a policy page */
  await pgx.click('#ft a[href="/policies/terms"]'); await wait(700);
  ok(pgx.url() === base + '/policies/terms' && /Terms/.test(await h1()), 'a policy page opens at /policies/terms');
  /* to a #-page from a clean page, tidy address */
  await pgx.click('#ft a[href="#become-teacher"]'); await wait(700);
  ok(pgx.url() === base + '/become-a-mentor', 'the mentor page now has a clean address (so a shared link shows its own preview): ' + pgx.url());
  ok(await pgx.evaluate(() => window.__same === 'yes'), 'still no reload');
  ok(!/Terms/.test(await h1()), 'the other page replaced the policy page');
  /* back button */
  await pgx.goBack(); await wait(700);
  ok(pgx.url() === base + '/policies/terms' && /Terms/.test(await h1()), 'back returns to the policy page: ' + pgx.url());
  await pgx.goBack(); await wait(700);
  ok(pgx.url() === base + '/faq' && /FAQ/.test(await h1()), 'back returns to the FAQ page');
  await pgx.goForward(); await wait(500);
  ok(pgx.url() === base + '/policies/terms', 'forward works');
  /* old links still work */
  await pgx.goto(base + '/#about'); await wait(900);
  ok(/About us/.test(await h1()), 'the old #about link still opens About');
  await pgx.goto(base + '/#policy-terms'); await wait(900);
  ok(/Terms/.test(await h1()), 'the old #policy-terms link still opens the policy');
  await pgx.goto(base + '/#faq'); await wait(900);
  ok(/FAQ/.test(await h1()), 'the old #faq link still opens FAQ');
  /* an old hash on top of a clean path: the hash wins, address is tidied */
  await pgx.goto(base + '/about#courses'); await wait(900);
  ok(!/About us/.test(await h1()), '/about#courses shows courses, not About');
  await pgx.goto(base + '/'); await wait(900);
  await pgx.click('#hd a[href="/courses"]'); await wait(800);
  ok(pgx.url() === base + '/courses', 'the Courses menu goes to /courses: ' + pgx.url());

  /* catalog pages in the browser */
  await pgx.goto(base + '/course/ssc-math-course-1-c1'); await wait(1500);
  ok(/SSC Math Course 1/.test(await h1()), 'a course opens from its address');
  ok(await pgx.evaluate(() => !!document.querySelector('.cd-hero, .cd')), 'the full course page (with enrol box) takes over');
  ok(await pgx.evaluate(() => /SSC Math Course 1/.test(document.title)), 'the title is the course');
  await pgx.goto(base + '/course/old-name-c1'); await wait(1500);
  ok(/SSC Math Course 1/.test(await h1()), 'an old name still opens the right course');
  await pgx.goto(base + '/mentors'); await wait(1200);
  ok(await pgx.evaluate(() => !!document.querySelector('#app a[href="/mentor/mahmudul-hasan-' + '11111111-2222-4333-8444-555555555555' + '"]')), 'the mentors page links to a clean mentor address');
  await pgx.evaluate(() => { window.__same2 = 1; });
  await pgx.click('#app a[href^="/mentor/"]'); await wait(900);
  ok(/Mahmudul Hasan/.test(await h1()) && pgx.url().includes('/mentor/mahmudul-hasan-'), 'clicking a mentor opens the mentor page: ' + pgx.url());
  await pgx.click('#app a[href^="/course/"]'); await wait(900);
  ok(pgx.url().includes('/course/ssc-math') && await pgx.evaluate(() => window.__same2 === 1), 'clicking a course opens it without a reload: ' + pgx.url());
  await pgx.goBack(); await wait(700);
  ok(pgx.url().includes('/mentor/'), 'back returns to the mentor');
  await pgx.goto(base + '/#course-c1'); await wait(1200);
  ok(/SSC Math Course 1/.test(await h1()), 'the old #course-c1 link still works');
  await pgx.goto(base + '/#teacher-' + '11111111-2222-4333-8444-555555555555'); await wait(1200);
  ok(/Mahmudul Hasan/.test(await h1()), 'the old #teacher-… link still works');
  await pgx.goto(base + '/courses'); await wait(1200);
  ok(await pgx.evaluate(() => !!document.querySelector('#results, .cc')), 'the course list works at /courses');

  /* blog and program pages in the browser */
  await pgx.goto(base + '/blog'); await wait(1500);
  ok(await pgx.evaluate(() => !!document.querySelector('#app a[href="/blog/five-habits-of-students-who-score-well-brabc12"]')), 'the blog page links posts to clean addresses');
  await pgx.evaluate(() => { window.__same3 = 1; });
  await pgx.click('#app a[href="/blog/five-habits-of-students-who-score-well-brabc12"]'); await wait(900);
  ok(/Five habits/.test(await h1()) && pgx.url().endsWith('-brabc12') && await pgx.evaluate(() => window.__same3 === 1), 'a post opens without a reload: ' + pgx.url());
  await pgx.goto(base + '/blog/old-name-brabc12'); await wait(1500);
  ok(/Five habits/.test(await h1()), 'an old post name opens the right post');
  await pgx.goto(base + '/courses/ssc'); await wait(1500);
  ok(await pgx.evaluate(() => { const f = document.querySelector('#f-program'); return !f || f.value === 'ssc'; }), 'a program address opens the list filtered to it');

  /* the Bangla pages in the browser */
  await pgx.goto(base + '/bn/about'); await wait(1300);
  ok(/আমাদের কথা/.test(await h1()) && await pgx.evaluate(() => document.documentElement.lang === 'bn'), '/bn/about opens in Bangla');
  ok(await pgx.evaluate(() => !!document.querySelector('#ft a[href="/bn/faq"]') && !document.querySelector('#ft a[href="/faq"]')), 'in Bangla the footer links go to /bn/ addresses');
  await pgx.evaluate(() => { window.__same4 = 1; });
  await pgx.click('#ft a[href="/bn/faq"]'); await wait(800);
  ok(pgx.url() === base + '/bn/faq' && await pgx.evaluate(() => window.__same4 === 1), 'a Bangla link keeps the page and the language: ' + pgx.url());
  await pgx.click('[data-act="lang"]'); await wait(700);
  ok(pgx.url() === base + '/faq' && /FAQ/.test(await h1()), 'switching to English moves /bn/faq to /faq: ' + pgx.url());
  await pgx.click('[data-act="lang"]'); await wait(700);
  ok(pgx.url() === base + '/bn/faq', 'switching back goes to /bn/faq');
  await pgx.goto(base + '/about'); await wait(1200);
  ok(/About us/.test(await h1()), '/about is English even when Bangla was chosen before');
  await pgx.goto(base + '/bn/course/ssc-math-course-1-c1'); await wait(1500);
  ok(/এসএসসি গণিত/.test(await h1()), 'a Bangla course page opens in Bangla');
  await pgx.goto(base + '/bn'); await wait(1300);
  ok(await pgx.evaluate(() => /সেরা শিক্ষক/.test(document.title) && document.documentElement.lang === 'bn'), '/bn is the Bangla home page');
  await pgx.evaluate(() => localStorage.setItem('chaatro-lang', 'en')); await pgx.goto(base + '/'); await wait(900);

  /* old #-addresses end up on the clean address; sign-in and payment pages keep working */
  const T0 = '11111111-2222-4333-8444-555555555555';
  for (const [from, to] of [['#about', '/about'], ['#faq', '/faq'], ['#contact', '/contact'], ['#how-it-works', '/how-it-works'], ['#become-teacher', '/become-a-mentor'], ['#policy-terms', '/policies/terms'], ['#courses', '/courses'], ['#teachers', '/mentors'], ['#blog', '/blog'],
    ['#course-c1', '/course/ssc-math-course-1-c1'], ['#course-c1_s2', '/course/ssc-math-course-1-c1'], ['#teacher-' + T0, '/mentor/mahmudul-hasan-' + T0], ['#post-bpbrabc12', '/blog/five-habits-of-students-who-score-well-brabc12']]) {
    await pgx.goto(base + '/' + from); await wait(1400);
    ok(new URL(pgx.url()).pathname === to && !new URL(pgx.url()).hash, 'old ' + from + ' is shown at ' + to + ': ' + pgx.url().replace(base, ''));
  }
  for (const h of ['#login', '#signup', '#checkout-c1', '#eps-return-T1', '#institution-onboard']) {
    await pgx.goto(base + '/' + h); await wait(900);
    ok(new URL(pgx.url()).hash === h, h + ' stays a #-address (no clean twin)');
  }
  await pgx.evaluate(() => localStorage.setItem('chaatro-lang', 'bn')); await pgx.goto('about:blank'); await pgx.goto(base + '/#about'); await wait(1400);
  ok(new URL(pgx.url()).pathname === '/bn/about', 'in Bangla an old #about goes to /bn/about: ' + pgx.url());
  await pgx.evaluate(() => localStorage.setItem('chaatro-lang', 'en'));
  /* back button after an old link */
  await pgx.goto(base + '/about'); await wait(900); await pgx.goto(base + '/#faq'); await wait(1200);
  ok(new URL(pgx.url()).pathname === '/faq', 'old #faq -> /faq');
  await pgx.goBack(); await wait(800);
  ok(new URL(pgx.url()).pathname === '/about' && /About us/.test(await h1()), 'back from it returns to the page before');
  /* signing in from a clean page returns to that page */
  await pgx.goto(base + '/course/ssc-math-course-1-c1'); await wait(1500);
  ok(await pgx.evaluate(() => CH.routeHash()) === '#course-c1', 'a course page knows its #-form for the return after sign-in');
  ok(await pgx.evaluate(() => sessionStorage.getItem('chaatro_prev')) === '#course-c1', 'the "back to this page" memory is the #-form');
  await pgx.evaluate(() => { localStorage.removeItem('chaatro_return'); let b = document.querySelector('[data-google]'); if (!b) { b = document.createElement('button'); b.setAttribute('data-google', ''); document.body.appendChild(b); } b.click(); });
  await wait(500);
  ok(await pgx.evaluate(() => localStorage.getItem('chaatro_return')) === '#course-c1', 'sign-in from /course/... remembers #course-c1: ' + await pgx.evaluate(() => localStorage.getItem('chaatro_return')));
  await pgx.goto(base + '/about'); await wait(900);
  await pgx.evaluate(() => { localStorage.removeItem('chaatro_return'); });
  /* the return itself: a #-form lands on the clean page */
  await pgx.goto(base + '/#course-c1'); await wait(1400);
  ok(new URL(pgx.url()).pathname === '/course/ssc-math-course-1-c1', 'coming back with #course-c1 lands on the course page');
  /* a visitor going to checkout from a clean course page */
  const en = await pgx.evaluate(() => { const b = document.querySelector('[data-act="enroll"]'); if (b) { b.click(); return true; } return false; });
  await wait(900);
  if (en) ok(new URL(pgx.url()).hash.startsWith('#checkout-') && new URL(pgx.url()).pathname === '/', 'Enroll opens the checkout as a #-page: ' + pgx.url());
  else ok(true, 'no enrol button in this mock (skipped)');
  /* home, login and the language switch */
  await pgx.goto(base + '/'); await wait(1000);
  ok(await pgx.evaluate(() => /Best Teachers Across Bangladesh/.test(document.title)), 'the home page keeps its own title');
  await pgx.goto(base + '/#login'); await wait(900);
  ok(await pgx.evaluate(() => !!document.querySelector('[data-google]')), 'the login page still has the Google button');
  await pgx.goto(base + '/contact'); await wait(1000);
  ok(await pgx.evaluate(() => !!document.querySelector('form[data-form="contact"]')), 'the contact form works on /contact');
  await pgx.click('[data-act="lang"]'); await wait(500);
  ok(pgx.url() === base + '/bn/contact' && /যোগাযোগ/.test(await h1()), 'the language switch keeps the page and moves to /bn/contact: ' + pgx.url());
  ok(!errs.length, 'no page errors: ' + [...new Set(errs)].slice(0, 3).join(' | '));
  await br.close(); srv.close();
  console.log(pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('HARNESS FAILED', e.stack); process.exit(1); });
