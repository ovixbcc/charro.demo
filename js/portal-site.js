/* অ্যাডমিন → Website settings: পাবলিক ওয়েবসাইটের লোগো, ব্যানার, মেনু, লেখা ও রং */
(function () {
  'use strict';
  const PX = window.PX, { T, esc, ic } = PX, UI = PX.ui, A = PX.ACT, F = PX.FORMS, SD = () => SITE.data;
  const MAXKB = { logo: 600, logoFooter: 600, favicon: 150, img: 1200 };
  const LOGO = { side: 600, limit: 130000, type: 'image/webp' };
  const SIZE = { logo: LOGO, logoFooter: LOGO, favicon: { side: 128, limit: 60000, type: 'image/png' }, img: { side: 1280, limit: 360000, type: 'image/webp' } };
  const done = (msg) => { const ok = SITE.save(); SITE.apply(); if (window.CH && CH.rerender) CH.rerender(); PX.toast(ok ? msg : T('সংরক্ষিত হয়েছে, কিন্তু ব্রাউজারে জায়গা কম — ছবি ছোট করুন', 'Applied, but browser storage is full — use smaller images')); PX.refresh(); };

  /* ---- ছবি আপলোড ফিল্ড ---- */
  const imgField = (name, cur, label, kind) => `<div class="fld full"><label>${label}</label><div class="thf"><div class="thf-prev" data-thp>${cur ? `<img src="${cur}" alt="">` : T('ছবি নেই (ডিফল্ট)', 'No image (default)')}</div>
    <div><label class="btn btn-o btn-sm upl">${ic('upload')} ${T('ছবি বাছুন', 'Choose image')}<input type="file" accept="image/png,image/jpeg,image/webp" data-pc="siteimg" data-kind="${kind || 'img'}" hidden></label> <button type="button" class="btn btn-o btn-sm" data-pa="siteimgclear">${T('ডিফল্টে ফিরুন', 'Use default')}</button>
    <small class="soft" style="display:block">${T('সর্বোচ্চ ', 'Max ')}${MAXKB[kind || 'img']} KB</small><small class="err" data-the role="alert"></small><input type="hidden" name="${name}" value="${cur ? esc(cur) : ''}"></div></div></div>`;
  PX.CHG.siteimg = el => {
    const f = el.files[0], box = el.closest('.thf'), er = box.querySelector('[data-the]'), max = MAXKB[el.dataset.kind || 'img'] * 1024; if (!f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > max) { el.value = ''; er.textContent = T('সীমার মধ্যে PNG/JPG/WebP ছবি দিন', 'Choose a PNG/JPG/WebP within the size limit'); return; }
    er.textContent = '';
    PX.shrink(f, SIZE[el.dataset.kind || 'img'] || SIZE.img).then(url => { box.querySelector('input[type=hidden]').value = url; box.querySelector('[data-thp]').innerHTML = `<img src="${url}" alt="">`; },
      () => { el.value = ''; er.textContent = T('ছবিটি পড়া যায়নি; অন্য ছবি দিন', 'Could not read this image; choose another'); });
  };
  A.siteimgclear = a => { const box = a.closest('.thf'); box.querySelector('input[type=hidden]').value = ''; box.querySelector('[data-thp]').textContent = T('ছবি নেই (ডিফল্ট)', 'No image (default)'); };

  /* ---- লেখার এডিটর ---- */
  const GL = { nav: ['হেডার মেনু', 'Header menu'], ft: ['ফুটার', 'Footer'], p: ['নীতিমালার নাম', 'Policy names'], ct: ['যোগাযোগ পেজ', 'Contact page'], ab: ['আমাদের কথা', 'About us'], hw: ['কীভাবে কাজ করে', 'How it works'], bt: ['মেন্টর হোন (পেজ)', 'Become a mentor'], pol: ['নীতিমালার লেখা', 'Policy texts'], s1: ['স্লাইড ১', 'Slide 1'], s2: ['স্লাইড ২', 'Slide 2'], s3: ['স্লাইড ৩', 'Slide 3'], bd: ['বান্ডেল', 'Bundles'], ck: ['চেকআউট', 'Checkout'], f: ['ফিল্টার ও ফর্ম', 'Filters & forms'], faq: ['প্রশ্নোত্তর', 'FAQ'], blog: ['ব্লগ', 'Blog'], fmt: ['ক্লাসের ধরন', 'Class types'], cmp: ['তুলনা', 'Compare'] };
  const grpOf = k => k.split('_')[0];
  const ST = () => PX.S.site || (PX.S.site = { g: 'ft', q: '' });
  const keys = () => Object.keys(I.bn);
  const matches = () => { const s = ST(), q = s.q.trim().toLowerCase(); return keys().filter(k => (s.g === 'all' || grpOf(k) === s.g) && (!q || k.toLowerCase().includes(q) || (I.bn[k] || '').toLowerCase().includes(q) || (I.en[k] || '').toLowerCase().includes(q))); };
  const row = k => { const ob = SD().texts.bn[k], oe = SD().texts.en[k], ed = ob || oe;
    return `<form data-pf="sitetxt" data-k="${k}" class="sitetxt${ed ? ' ed' : ''}"><div class="sk"><code>${esc(k)}</code>${ed ? `<span class="chip chip-ok">${T('বদলানো', 'Edited')}</span>` : ''}</div>
      <div class="fgrid"><div class="fld half"><label>বাংলা</label><textarea name="bn" rows="2">${esc(ob || I.bn[k] || '')}</textarea></div><div class="fld half"><label>English</label><textarea name="en" rows="2">${esc(oe || I.en[k] || '')}</textarea></div></div>
      <div class="btns"><button class="btn btn-p btn-sm">${T('সংরক্ষণ', 'Save')}</button>${ed ? ` <button type="button" class="btn btn-o btn-sm" data-pa="sitetxtreset" data-k="${k}">${T('ডিফল্টে ফিরুন', 'Reset')}</button>` : ''}</div></form>`; };
  const listHtml = () => { const m = matches(), show = m.slice(0, 25); return `<p class="soft">${T('মিলেছে: ', 'Matches: ')}<b>${m.length}</b>${m.length > 25 ? T(' (প্রথম ২৫টি দেখানো হচ্ছে — সার্চ করে ছোট করুন)', ' (showing first 25 — narrow it with search)') : ''}</p>${show.map(row).join('') || UI.empty(T('কিছু মেলেনি', 'No match'))}`; };
  const textEditor = () => { const s = ST(), gs = [...new Set(keys().map(grpOf))].sort(); return `<div class="bar-t site-f"><select data-pc="sitegrp">${[['all', T('সব লেখা', 'All text')]].concat(gs.map(g => [g, (GL[g] ? T(GL[g][0], GL[g][1]) : g) + ' (' + keys().filter(k => grpOf(k) === g).length + ')'])).map(o => `<option value="${o[0]}"${o[0] === s.g ? ' selected' : ''}>${esc(o[1])}</option>`).join('')}</select><input type="search" class="srch" placeholder="${T('কী বা লেখা খুঁজুন', 'Search key or text')}" value="${esc(s.q)}" data-pi="sitefilter"></div><div id="site-list">${listHtml()}</div>`; };
  PX.CHG.sitefilter = el => { ST().q = el.value; document.getElementById('site-list').innerHTML = listHtml(); };
  PX.CHG.sitegrp = el => { ST().g = el.value; ST().q = ''; PX.refresh(); };
  F.sitetxt = (f, d) => { const k = f.dataset.k, tx = SD().texts; (d.bn || '').trim() && (d.bn.trim() !== I.bn[k]) ? tx.bn[k] = d.bn.trim() : delete tx.bn[k]; (d.en || '').trim() && (d.en.trim() !== I.en[k]) ? tx.en[k] = d.en.trim() : delete tx.en[k]; done(T('লেখা হালনাগাদ হয়েছে', 'Text updated')); };
  A.sitetxtreset = a => { delete SD().texts.bn[a.dataset.k]; delete SD().texts.en[a.dataset.k]; done(T('ডিফল্টে ফিরেছে', 'Reset to default')); };

  /* ---- ব্র্যান্ড ও লোগো ---- */
  const SOC_F = [['facebook', 'Facebook', 'https://facebook.com/yourpage'], ['whatsapp', 'WhatsApp', 'https://wa.me/8801XXXXXXXXX'], ['tiktok', 'TikTok', 'https://tiktok.com/@yourname'], ['linkedin', 'LinkedIn', 'https://linkedin.com/company/yourpage'], ['instagram', 'Instagram', 'https://instagram.com/yourname']];
  const brand = () => { const b = SD().brand; return UI.card(T('ব্র্যান্ড, লোগো ও রং', 'Brand, logo & colour'), `<form data-pf="sitebrand" class="fgrid">
    ${UI.fi({ name: 'name', label: T('সাইটের নাম (ব্রাউজার ট্যাব ও লোগোর alt)', 'Site name (browser tab & logo alt)'), val: b.name, ph: 'ছাত্র.com' })}
    ${imgField('logo', b.logo, T('হেডার লোগো', 'Header logo'), 'logo')}
    ${imgField('logoFooter', b.logoFooter, T('ফুটার লোগো (ফাঁকা থাকলে হেডার লোগো)', 'Footer logo (blank = header logo)'), 'logoFooter')}
    ${imgField('favicon', b.favicon, T('ফেভিকন (ব্রাউজার ট্যাবের আইকন)', 'Favicon (browser tab icon)'), 'favicon')}
    <div class="fld half"><label>${T('প্রধান রং', 'Primary colour')}</label><div class="clr"><input type="color" name="colorpick" value="${/^#[0-9a-f]{6}$/i.test(b.color) ? b.color : '#8C52FF'}" data-pi="sitecolor"><input name="color" value="${esc(b.color)}" placeholder="#8C52FF" maxlength="7"></div><small class="soft">${T('ফাঁকা = ডিফল্ট বেগুনি', 'Blank = default purple')}</small></div>
    ${UI.fi({ name: 'copyright', label: T('ফুটারের কপিরাইট লাইন (ফাঁকা = ডিফল্ট)', 'Footer copyright line (blank = default)'), half: 1, val: b.copyright })}
    ${UI.fi({ name: 'onboardVideo', label: T('মেন্টর অনবোর্ডিং ভিডিও (ইউটিউব লিংক)', 'Mentor onboarding video (YouTube link)'), val: b.onboardVideo || '', ph: 'https://youtu.be/…' })}
    <div class="fld full"><label>${T('ফুটারের সোশ্যাল লিংক (ফাঁকা = দেখাবে না; https:// দিয়ে পুরো লিংক)', 'Footer social links (blank = hidden; full https:// link)')}</label></div>
    ${SOC_F.map(x => UI.fi({ name: 'soc_' + x[0], label: x[1], half: 1, val: (b.social || {})[x[0]] || '', ph: x[2] })).join('')}
    <div class="fld"><small class="err" id="sb-err" role="alert"></small><button class="btn btn-p">${T('সংরক্ষণ ও প্রয়োগ', 'Save & apply')}</button></div></form>`); };
  PX.CHG.sitecolor = el => { el.form.elements.color.value = el.value; };
  F.sitebrand = (f, d) => { const er = f.querySelector('#sb-err'), c = (d.color || '').trim(); if (c && !/^#[0-9a-f]{6}$/i.test(c)) { er.textContent = T('রং #RRGGBB ফরম্যাটে দিন', 'Colour must be like #8C52FF'); return; } const social = {}; for (const x of SOC_F) { const v = (d['soc_' + x[0]] || '').trim(); if (v && !/^https:\/\/[^\s"'<>`]{3,280}$/.test(v)) { er.textContent = T(x[1] + ' লিংক ঠিক নয়। https:// দিয়ে পুরো লিংক দিন', x[1] + ' link is not valid. Use a full https:// link'); return; } if (v) social[x[0]] = v; }
    const ov = (d.onboardVideo || '').trim(); if (ov && !(window.CH && CH.ytId(ov))) { er.textContent = T('অনবোর্ডিং ভিডিওর লিংক ঠিক নয়। ইউটিউবের পুরো লিংক দিন', 'The onboarding video link is not valid. Use a full YouTube link'); return; }
    Object.assign(SD().brand, { social, onboardVideo: ov, name: (d.name || '').trim(), logo: d.logo || '', logoFooter: d.logoFooter || '', favicon: d.favicon || '', color: c, copyright: (d.copyright || '').trim() }); done(T('ব্র্যান্ড সেটিংস প্রয়োগ হয়েছে', 'Brand settings applied')); };

  /* ---- ব্যানার ---- */
  const banners = () => { const b = SD().bar;
    const bar = UI.card(T('টপ অ্যানাউন্সমেন্ট বার (সব পেজের ওপরে)', 'Top announcement bar (above every page)'), `<form data-pf="sitebar" class="fgrid"><label class="ck full"><input type="checkbox" name="on" ${b.on ? 'checked' : ''}><span>${T('বারটি দেখান', 'Show the bar')}</span></label>
      ${UI.fi({ name: 'tbn', label: T('লেখা (বাংলা)', 'Text (Bangla)'), val: b.text.bn, half: 1 })}${UI.fi({ name: 'ten', label: T('লেখা (English)', 'Text (English)'), val: b.text.en, half: 1 })}
      ${UI.fi({ name: 'link', label: T('লিংক (ঐচ্ছিক, যেমন #courses)', 'Link (optional, e.g. #courses)'), val: b.link, half: 1 })}
      <div class="fld half"><label>${T('ব্যাকগ্রাউন্ড রং', 'Background colour')}</label><input type="color" name="bg" value="${esc(b.bg || '#8C52FF')}"></div>
      <div class="fld"><button class="btn btn-p">${T('সংরক্ষণ', 'Save')}</button></div></form>`);
    const sl = CH.SLIDES.map(s => { const o = SD().slides[s.k] || {}, g = (sfx, l) => (SD().texts[l][s.k + sfx] || I[l][s.k + sfx] || '');
      return UI.card(T('হোম ব্যানার স্লাইড', 'Home banner slide') + ' — ' + s.k.toUpperCase(), `<form data-pf="siteslide" data-k="${s.k}" class="fgrid"><label class="ck full"><input type="checkbox" name="show" ${o.off ? '' : 'checked'}><span>${T('এই স্লাইড দেখান', 'Show this slide')}</span></label>
        ${imgField('img', o.img, T('ব্যানার ছবি (ফাঁকা = ডিফল্ট ইলাস্ট্রেশন)', 'Banner image (blank = default illustration)'), 'img')}
        ${[['e', T('ছোট শিরোনাম', 'Eyebrow')], ['t', T('মূল শিরোনাম', 'Headline')], ['d', T('বিবরণ', 'Description')], ['c', T('বাটনের লেখা', 'Button text')]].map(x => `${UI.fi({ name: x[0] + '_bn', label: x[1] + ' (বাংলা)', val: g('_' + x[0], 'bn'), half: 1 })}${UI.fi({ name: x[0] + '_en', label: x[1] + ' (English)', val: g('_' + x[0], 'en'), half: 1 })}`).join('')}
        <div class="fld"><button class="btn btn-p">${T('সংরক্ষণ', 'Save')}</button></div></form>`); }).join('');
    return bar + sl; };
  F.sitebar = (f, d) => { Object.assign(SD().bar, { on: !!(d.on && d.on.length), text: { bn: (d.tbn || '').trim(), en: (d.ten || '').trim() }, link: (d.link || '').trim(), bg: d.bg || '#8C52FF' }); done(T('টপ বার সংরক্ষিত', 'Top bar saved')); };
  F.siteslide = (f, d) => { const k = f.dataset.k, tx = SD().texts; SD().slides[k] = { off: !(d.show && d.show.length), img: d.img || '' }; ['e', 't', 'd', 'c'].forEach(x => { ['bn', 'en'].forEach(l => { const v = (d[x + '_' + l] || '').trim(), key = k + '_' + x; if (v && v !== I[l][key]) tx[l][key] = v; else delete tx[l][key]; }); }); done(T('স্লাইড সংরক্ষিত', 'Slide saved')); };

  /* ---- হেডার ও মেনু ---- */
  const NAVK = [['home', 'nav_home'], ['courses', 'nav_courses'], ['teachers', 'nav_teachers'], ['how', 'nav_how'], ['blog', 'nav_blog'], ['contact', 'nav_contact'], ['become', 'nav_become']];
  const menu = () => UI.card(T('হেডার মেনু', 'Header menu'), `<p class="soft">${T('মেনুর নাম বদলান বা কোনো আইটেম লুকিয়ে রাখুন।', 'Rename menu items or hide any of them.')}</p><form data-pf="sitenav" class="fgrid">${NAVK.concat([['login', 'login'], ['signup', 'signup']]).map(([n, k]) => `<div class="fld full navrow"><label class="ck"><input type="checkbox" name="show_${n}" ${SD().nav.hidden[n] ? '' : 'checked'}><span><code>${n}</code></span></label><input name="bn_${k}" value="${esc(SD().texts.bn[k] || I.bn[k] || '')}" placeholder="বাংলা"><input name="en_${k}" value="${esc(SD().texts.en[k] || I.en[k] || '')}" placeholder="English"></div>`).join('')}<div class="fld"><button class="btn btn-p">${T('সংরক্ষণ', 'Save')}</button></div></form>`);
  F.sitenav = (f, d) => { const tx = SD().texts; NAVK.concat([['login', 'login'], ['signup', 'signup']]).forEach(([n, k]) => { if (n !== 'login' && n !== 'signup') SD().nav.hidden[n] = !(d['show_' + n] && d['show_' + n].length); ['bn', 'en'].forEach(l => { const v = (d[l + '_' + k] || '').trim(); if (v && v !== I[l][k]) tx[l][k] = v; else delete tx[l][k]; }); }); done(T('মেনু সংরক্ষিত', 'Menu saved')); };

  /* ---- ব্যাকআপ / রিসেট ---- */
  A.siteexp = () => XL.save(new Blob([JSON.stringify(SD(), null, 2)], { type: 'application/json' }), 'chaatro-website-settings.json');
  PX.CHG.siteimp = el => { const f = el.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const o = JSON.parse(r.result); if (!o || typeof o !== 'object' || !o.brand || !o.texts) throw 0; SITE.replace(o); done(T('সেটিংস ইমপোর্ট হয়েছে', 'Settings imported')); } catch (e) { PX.toast(T('সঠিক সেটিংস ফাইল নয়', 'Not a valid settings file')); } }; r.readAsText(f); };
  A.sitereset = () => { if (!confirm(T('সব ওয়েবসাইট সেটিংস ডিফল্টে ফিরবে। নিশ্চিত?', 'Reset all website settings to default?'))) return; SITE.reset(); done(T('ডিফল্টে ফিরেছে', 'Reset to defaults')); };
  const backup = () => UI.card(T('ব্যাকআপ ও রিসেট', 'Backup & reset'), `<p class="soft">${T('JSON ফাইল ডাউনলোড করে এই সেটিংসের ব্যাকআপ রাখতে পারেন।', 'You can keep a backup of these settings by downloading the JSON file.')}</p><div class="btns"><button class="btn btn-o btn-sm" data-pa="siteexp">${ic('download')} ${T('JSON এক্সপোর্ট', 'Export JSON')}</button> <label class="btn btn-o btn-sm upl">${ic('upload')} ${T('JSON ইমপোর্ট', 'Import JSON')}<input type="file" accept="application/json" data-pc="siteimp" hidden></label> <button class="btn btn-o btn-sm danger" data-pa="sitereset">${T('সব ডিফল্টে ফেরান', 'Reset everything')}</button> <a class="btn btn-p btn-sm" href="#home" target="_blank" rel="noopener">${ic('arrow')} ${T('ওয়েবসাইট দেখুন', 'Open website')}</a></div>`);

  /* ---- Cadet College page: title, text, facts box, sections, FAQ and picture, Bangla and English apart ---- */
  const CADL = () => PX.S.cadetLang || 'bn';
  const cadetRows = { f: (i, v) => `<div class="cdr" data-row><input name="fact_${i}" value="${esc(v || '')}" maxlength="240" placeholder="${T('যেমন: ক্লাস ৬ থেকে ৮', 'e.g. Classes 6 to 8')}"><button type="button" class="btn btn-o btn-sm danger" data-pa="cdrm" aria-label="${T('মুছুন', 'Remove')}">✕</button></div>`,
    s: (i, x) => `<div class="cdr cdr-b" data-row><div class="cdr-h"><b>${T('সেকশন', 'Section')}</b><button type="button" class="btn btn-o btn-sm danger" data-pa="cdrm">✕ ${T('মুছুন', 'Remove')}</button></div>${UI.fi({ name: 'sh_' + i, label: T('হেডিং', 'Heading'), val: x.h || '', full: 1 })}${UI.fi({ name: 'sp_' + i, label: T('লেখা', 'Text'), rows: 6, val: x.p || '', full: 1 })}</div>`,
    q: (i, x) => `<div class="cdr cdr-b" data-row><div class="cdr-h"><b>${T('প্রশ্ন', 'Question')}</b><button type="button" class="btn btn-o btn-sm danger" data-pa="cdrm">✕ ${T('মুছুন', 'Remove')}</button></div>${UI.fi({ name: 'fq_' + i, label: T('প্রশ্ন', 'Question'), val: x.q || '', full: 1 })}${UI.fi({ name: 'fa_' + i, label: T('উত্তর', 'Answer'), rows: 3, val: x.a || '', full: 1 })}</div>`};
  const cadetBox = (key, label, items, mk, addTxt) => `<div class="fld full"><label>${label}</label><div id="cd-${key}" data-n="${items.length}">${items.map((x, i) => mk(i, x)).join('')}</div><button type="button" class="btn btn-o btn-sm" data-pa="cdadd" data-k="${key}">+ ${addTxt}</button></div>`;
  A.cdadd = a => { const box = document.getElementById('cd-' + a.dataset.k); if (!box) return; const n = +box.dataset.n || 0; box.dataset.n = n + 1; box.insertAdjacentHTML('beforeend', cadetRows[a.dataset.k](n, {})); };
  A.cdrm = a => { const row = a.closest('[data-row]'); if (row) row.remove(); };
  PX.CHG.cadetlang = el => { PX.S.cadetLang = el.value; PX.refresh(); };
  const cadetUI = () => {
    const l = CADL(), R = CHCADET.resolve(SD().cadet, l, I[l]), c = SD().cadet || {};
    return UI.card(T('ক্যাডেট পেজের ছবি', 'Cadet page picture'), `<p class="soft">${T('বাংলা ও ইংরেজি দুই পেজেই একই ছবি। ছবির বর্ণনা (alt) নিচের লেখার ফর্মে ভাষা অনুযায়ী দিন।', 'The same picture is used on the Bangla and English pages. Write the picture description (alt text) per language in the text form below.')}</p><form data-pf="cadetimg" class="fgrid">${imgField('img', c.img || '', T('হিরো ছবি', 'Hero image'))}<div class="fld"><button class="btn btn-p">${T('ছবি সংরক্ষণ', 'Save picture')}</button></div></form>`)
      + UI.card(T('ক্যাডেট পেজের লেখা', 'Cadet page content'), `<div class="bar-t site-f"><select data-pc="cadetlang" aria-label="${T('ভাষা', 'Language')}"><option value="bn"${l === 'bn' ? ' selected' : ''}>বাংলা</option><option value="en"${l === 'en' ? ' selected' : ''}>English</option></select>
        <a class="btn btn-o btn-sm" href="${l === 'bn' ? '/bn' : ''}/cadet-college-admission" target="_blank" rel="noopener">${ic('arrow')} ${T('পেজ দেখুন', 'Open the page')}</a></div>
        <p class="soft">${T('খালি রাখলে ঠিক যে লেখা এখন পেজে আছে সেটাই দেখানো হয়। সেকশন বা প্রশ্ন সব মুছে সংরক্ষণ করলে পুরনো ডিফল্ট লেখা ফিরে আসে।', 'Leave a field empty to keep the built-in text. If you remove every section or question and save, the built-in ones come back.')}</p>
        <form data-pf="cadettxt" data-l="${l}" class="fgrid">
        ${UI.fi({ name: 'title', label: T('টাইটেল (গুগলে যা দেখায়)', 'Title (shown in Google)'), val: R.title, full: 1, hint: T('প্রায় ৬০ অক্ষরের মধ্যে রাখুন', 'Keep it around 60 characters') })}
        ${UI.fi({ name: 'desc', label: T('ডেসক্রিপশন (গুগলে যা দেখায়)', 'Description (shown in Google)'), rows: 2, val: R.desc, full: 1, hint: T('প্রায় ১৫৫ অক্ষরের মধ্যে রাখুন', 'Keep it around 155 characters') })}
        ${UI.fi({ name: 'h1', label: T('পেজের বড় হেডিং (H1)', 'Page heading (H1)'), val: R.h1, full: 1 })}
        ${UI.fi({ name: 'lead', label: T('হেডিংয়ের নিচের ছোট বর্ণনা (Lead)', 'Short intro under the heading (Lead)'), rows: 2, val: R.lead, full: 1 })}
        ${UI.fi({ name: 'alt', label: T('হিরো ছবির বর্ণনা (alt text)', 'Hero image description (alt text)'), val: ((SD().cadet || {})[l] || {}).alt || '', full: 1 })}
        ${cadetBox('f', T('"এক নজরে" বক্সের পয়েন্ট (একটার পর একটা)', '"At a glance" box points'), R.facts, cadetRows.f, T('পয়েন্ট যোগ', 'Add point'))}
        ${UI.fi({ name: 'updated', label: T('সর্বশেষ আপডেটের তারিখ', 'Last updated date'), type: 'date', val: R.updated, full: 1, hint: T('লেখা বদলালে তারিখটাও বদলান। খালি রাখলে তারিখ দেখাবে না।', 'Change it when you change the content. Empty = no date shown.') })}
        <p class="soft full">${T('লেখায় **মোটা**, *বাঁকা* আর "- " দিয়ে শুরু করা লাইন (তালিকা) চলবে।', 'In text you can use **bold**, *italic* and lines starting with "- " (a list).')}</p>
        ${cadetBox('s', T('সেকশন', 'Sections'), R.sections, cadetRows.s, T('সেকশন যোগ', 'Add section'))}
        ${cadetBox('q', T('প্রশ্নোত্তর (FAQ)', 'FAQ'), R.faq, cadetRows.q, T('প্রশ্ন যোগ', 'Add question'))}
        <div class="fld"><button class="btn btn-p">${T('সংরক্ষণ', 'Save')}</button></div></form>`);
  };
  F.cadetimg = (f, d) => { const c = SD().cadet = SD().cadet || { img: '', bn: {}, en: {} }; c.img = d.img || ''; done(T('ক্যাডেট পেজের ছবি সংরক্ষিত', 'Cadet page picture saved')); };
  F.cadettxt = (f, d) => {
    const l = f.dataset.l === 'en' ? 'en' : 'bn', D = CHCADET.defaults(I[l]), c = SD().cadet = SD().cadet || { img: '', bn: {}, en: {} };
    const idx = pre => Object.keys(d).filter(k => k.indexOf(pre) === 0).sort((a, b) => +a.slice(pre.length) - +b.slice(pre.length)).map(k => k.slice(pre.length));
    const same = (v, def) => (v || '').trim() === (def || '').trim() ? '' : (v || '').trim();
    const facts = idx('fact_').map(i => (d['fact_' + i] || '').trim()).filter(Boolean);
    const sections = idx('sh_').map(i => ({ h: (d['sh_' + i] || '').trim(), p: (d['sp_' + i] || '').trim() })).filter(x => x.h || x.p);
    const faq = idx('fq_').map(i => ({ q: (d['fq_' + i] || '').trim(), a: (d['fa_' + i] || '').trim() })).filter(x => x.q && x.a);
    const half = idx('fq_').some(i => ((d['fq_' + i] || '').trim() === '') !== ((d['fa_' + i] || '').trim() === ''));
    if (half) { PX.toast(T('প্রতিটি প্রশ্নের সঙ্গে উত্তর দিন (বা দুটোই খালি রাখুন)', 'Give every question an answer (or leave both empty)')); return; }
    const same2 = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    c[l] = { title: same(d.title, D.title), desc: same(d.desc, D.desc), h1: same(d.h1, D.h1), lead: same(d.lead, D.lead), alt: (d.alt || '').trim(), updated: d.updated || '', facts,
      sections: same2(sections, D.sections) ? [] : sections, faq: same2(faq, D.faq) ? [] : faq };
    done(T('ক্যাডেট পেজ সংরক্ষিত', 'Cadet page saved'));
  };
  PX.siteUI = () => { const cur = PX.S.tab.site || 'brand', tabs = [['brand', T('ব্র্যান্ড ও লোগো', 'Brand & logo')], ['banners', T('ব্যানার', 'Banners')], ['menu', T('হেডার ও মেনু', 'Header & menu')], ['cadet', T('ক্যাডেট পেজ', 'Cadet page')], ['text', T('পেজের লেখা', 'Page content')]];
    return UI.tabs('site', tabs, cur) + (cur === 'brand' ? brand() : cur === 'banners' ? banners() : cur === 'menu' ? menu() : cur === 'cadet' ? cadetUI() : UI.card(T('ফুটার, যোগাযোগ ও সব লেখা', 'Footer, contact & all text'), textEditor())) + backup(); };
})();
