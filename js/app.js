/* ছাত্র.com — ফ্রন্টএন্ড (পাবলিক ওয়েবসাইট)। ভ্যানিলা JS, হ্যাশ-রাউটিং। */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  let lang = 'en';
  try { const v = localStorage.getItem('chaatro-lang'); if (v === 'en' || v === 'bn') lang = v; } catch (e) { /* ignore */ }
  /* the address decides the language of a clean-address page: /bn/... is Bangla, the other clean addresses are English (and the choice is remembered) */
  const BNP = /^\/bn(\/|$)/, EN_PAGES = /^\/(cadet-college-admission|about|faq|contact|how-it-works|courses|course\/|mentors|mentor\/|blog|policies\/)/;
  try { const pth = location.pathname, want = BNP.test(pth) ? 'bn' : EN_PAGES.test(pth) ? 'en' : ''; if (want) { lang = want; localStorage.setItem('chaatro-lang', want); } } catch (e) { /* ignore */ }

  const t = k => { const o = SITE.data.texts[lang]; if (o && o[k]) return o[k]; return I[lang] && I[lang][k] != null ? I[lang][k] : (I.bn[k] != null ? I.bn[k] : k); };
  const BR = () => SITE.data.brand, sname = () => BR().name || 'ছাত্র.com';
  const L = o => (o ? (o[lang] || o.bn || '') : '');
  const BNUM = '০১২৩৪৫৬৭৮৯';
  const num = x => { const s = String(x); return lang === 'bn' ? s.replace(/\d/g, d => BNUM[d]) : s; };
  const money = x => '৳' + num(Math.round(x).toLocaleString('en-US'));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* a course description may carry simple marks: **bold**, *italic* and lines starting with "- " (a bullet list).
     The text is escaped FIRST, so nothing a teacher types can ever become HTML; only these three marks are turned into tags. */
  const richInline = x => esc(x).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<i>$1</i>');
  const rich = txt => { const out = []; let list = [], para = [];
    const flush = () => { if (list.length) { out.push('<ul>' + list.map(i => '<li>' + i + '</li>').join('') + '</ul>'); list = []; } if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } };
    String(txt == null ? '' : txt).split(/\r?\n/).forEach(l => { const m = /^\s*[-•]\s+(.*)$/.exec(l); if (m) { if (para.length) flush(); list.push(richInline(m[1])); } else if (!l.trim()) flush(); else { if (list.length) flush(); para.push(richInline(l.trim())); } });
    flush(); return out.join(''); };
  const plain = txt => String(txt == null ? '' : txt).replace(/\*\*?/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();
  const MON = {
    bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  };
  const fdate = iso => { const [y, m, d] = iso.split('-').map(Number); return num(d) + ' ' + MON[lang][m - 1] + (lang === 'bn' ? ' ' : ', ') + num(y); };
  /* An admin looking at a course that is still waiting for approval: the admin panel puts the course, shaped like a live one, in
     window.CHPREVIEW and opens #course-pv-<request id>. It lives in this page's memory only (never in COURSES, so it is not listed,
     not saved and not sold), and only the course page reads it. See A.cpv in js/portal-admin.js. */
  const pvCourse = id => { const p = window.CHPREVIEW; return p && p.preview === true && p.id === id && /^pv-/.test(String(id)) ? p : undefined; };
  const byId = (arr, id) => arr.find(x => x.id === id) || (arr === COURSES ? ((typeof SECS !== 'undefined' ? SECS.find(x => x.id === id) : undefined) || pvCourse(id)) : undefined);
  /* a course whose program has since been retired still draws: it simply carries no program label */
  const NOPROG = { id: '', code: '', bn: '', en: '', s: { bn: '', en: '' }, d: { bn: '', en: '' } };
  const progOf = c => byId(PROGRAMS, c && c.program) || NOPROG;
  /* ---------- popularity order: what has more courses / more students comes first ----------
     Programs: the cadet college is pinned first, then the program with more courses, then the list's own order.
     Subjects: more courses first ("Other" last). Mentors: more courses first, then more students.
     Courses: by their program's place, then featured, then the most enrolled. */
  const countBy = key => { const m = {}; liveCourses().forEach(c => { const k = c && c[key]; if (k) m[k] = (m[k] || 0) + 1; }); return m; };
  const progOrder = () => { const n = countBy('program'); return PROGRAMS.map((p, i) => [p, i]).filter(x => !x[0].hidden)
    .sort((a, b) => ((b[0].id === 'cadet') - (a[0].id === 'cadet')) || ((n[b[0].id] || 0) - (n[a[0].id] || 0)) || (a[1] - b[1])).map(x => x[0]); };
  const subjOrder = () => { const n = countBy('subject'); return SUBJECTS.map((x, i) => [x, i]).filter(x => !x[0].hidden)
    .sort((a, b) => ((a[0].id === 'other') - (b[0].id === 'other')) || ((n[b[0].id] || 0) - (n[a[0].id] || 0)) || (a[1] - b[1])).map(x => x[0]); };
  /* mentor lists (home page and mentors page): the most recently approved mentor comes first */
  const teachersRanked = () => pubTeachers().map((x, i) => [x, i]).sort((a, b) => ((b[0].since || 0) - (a[0].since || 0)) || (a[1] - b[1])).map(x => x[0]);
  const progRankMap = () => { const m = {}; progOrder().forEach((p, i) => { m[p.id] = i; }); return m; };
  /* a live course should always come with its teacher; if one is ever missing, the card still draws */
  const NOTEACH = { id: '', n: { bn: '—', en: '—' }, inst: { bn: '', en: '' }, inst2: { bn: '', en: '' }, dept: { bn: '', en: '' }, yr: { bn: '', en: '' }, feat: {}, subs: [], exp: 0, bio: { bn: '', en: '' }, rating: 0, reviews: 0, students: 0, badges: [], certs: [], co: [], web: {}, photo: '' };
  const teacherOf = c => byId(TEACHERS, c && c.teacher) || (c && c.preview === true && c.tc) || NOTEACH;   /* an admin preview carries its mentor's name with it */
  const pubTeachers = () => TEACHERS.filter(x => !x.off);   /* a teacher kept only for a student's paid course is never listed */
  /* every program gets one of the theme's own shades, in the order the list is kept */
  const PSHADES = ['#8C52FF', '#0E0B16', '#4A2BA8', '#241545', '#6B34E0', '#17102B', '#7A3FF0'];
  const PCOLOR = {}; PROGRAMS.forEach((p, i) => { PCOLOR[p.id] = PSHADES[i % PSHADES.length]; });
  const tx = (bn, en) => lang === 'bn' ? bn : en;
  const ctName = f => L(ctype(f)), isOneF = f => f === 'one';
  const fmtDesc = f => isOneF(f) ? t('one_fmt_d') : tx(`ব্যাচে সর্বোচ্চ ${num(ctSeats(f))} জন`, `Batch of up to ${ctSeats(f)}`);
  const grpNote = f => tx(`ব্যাচে সর্বোচ্চ ${num(ctSeats(f))} জন। সিট ভরে গেলে ভর্তি বন্ধ হবে।`, `Max ${ctSeats(f)} per batch. Enrollment closes when seats are full.`);
  const progColor = id => PCOLOR[id] || '#8C52FF';

  const IC = {
    chart: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17v-9M18 17v-7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .6 3.5 2.3 3.5 5.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    upload: '<path d="M12 16V4M6.5 9.5L12 4l5.5 5.5M4 20h16"/>',
    file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5L16 9.5"/>',
    download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10.5l5-3v9l-5-3"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    book: '<path d="M5 4h9a4 4 0 014 4v12H9a4 4 0 01-4-4z"/><path d="M5 16a4 4 0 014-4h9"/>',
    play: '<path d="M8 5l11 7-11 7z"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    award: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A15 15 0 013 6a2 2 0 012-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    pin: '<path d="M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    home: '<path d="M4 11l8-7 8 7v9H4z"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    repeat: '<path d="M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5"/>',
  };
  const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
  /* multi-colour Google "G" on a white tile, for every "Log in with Google" button */
  const gIcon = `<span class="g-ic" aria-hidden="true"><svg viewBox="0 0 18 18" width="16" height="16"><path fill="#EA4335" d="M9 3.48c1.69 0 2.83.73 3.48 1.34l2.54-2.48C13.46.89 11.43 0 9 0 5.48 0 2.44 2.02.96 4.96l2.91 2.26C4.6 5.05 6.62 3.48 9 3.48z"/><path fill="#4285F4" d="M17.64 9.2c0-.74-.06-1.28-.19-1.84H9v3.34h4.96c-.1.83-.64 2.08-1.84 2.92l2.84 2.2c1.7-1.57 2.68-3.88 2.68-6.62z"/><path fill="#FBBC05" d="M3.87 10.78A5.4 5.4 0 0 1 3.58 9c0-.62.11-1.22.29-1.78L.96 4.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l2.91-2.26z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.84-2.2c-.76.53-1.78.9-3.12.9-2.38 0-4.4-1.57-5.13-3.74L.96 13.04C2.44 15.98 5.48 18 9 18z"/></svg></span>`;
  const star = '<svg class="ic star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.7 6.1 20.8l1.2-6.5L2.5 9.7l6.6-.9z"/></svg>';
  const rate = r => !(+r > 0) ? '<span class="rate mute">—</span>' : `<span class="rate" aria-label="${num(r)} / ${num(5)}">${star}<b>${num(r.toFixed ? r.toFixed(1) : r)}</b></span>`;
  /* the average of the approved student ratings AND how many ratings it is made of; with none yet it says so */
  const rateN = (r, n) => !(+r > 0) ? `<span class="rate mute">${lang === 'bn' ? 'এখনো কোনো রেটিং নেই' : 'No ratings yet'}</span>` : `${rate(r)}<span class="mute rate-n">(${num(n || 0)} ${lang === 'bn' ? 'টি রেটিং' : (+n === 1 ? 'rating' : 'ratings')})</span>`;

  const initials = n => {
    const s = L(n).trim().split(/\s+/); return lang === 'bn' ? (s[0] || '').slice(0, 1) + (s[1] ? s[1].slice(0, 1) : '') : (s[0] || '').slice(0, 1) + (s[1] ? s[1].slice(0, 1) : '');
  };
  const LOOK = {
    t01: { g: 'm', skin: '#E8B48A', hair: '#1B1424', shirt: '#8C52FF', gl: 1 },
    t02: { g: 'f', skin: '#E3A87C', hair: '#241545', shirt: '#0E0B16' },
    t03: { g: 'm', skin: '#D99A6C', hair: '#3A2418', shirt: '#0E0B16' },
    t04: { g: 'h', skin: '#EDBF9A', hair: '#6B34E0', shirt: '#B794FF' },
    t05: { g: 'm', skin: '#D99A6C', hair: '#1B1424', shirt: '#6B34E0', gl: 1 },
    t06: { g: 'f', skin: '#E8B48A', hair: '#3A2418', shirt: '#8C52FF' },
    t07: { g: 'm', skin: '#E3A87C', hair: '#1B1424', shirt: '#4A2BA8' },
    t08: { g: 'h', skin: '#E8B48A', hair: '#17102B', shirt: '#8C52FF' },
    t09: { g: 'm', skin: '#EDBF9A', hair: '#3A2418', shirt: '#17102B' },
    t10: { g: 'f', skin: '#D99A6C', hair: '#1B1424', shirt: '#B794FF', gl: 1 },
    t11: { g: 'm', skin: '#E3A87C', hair: '#241545', shirt: '#8C52FF', gl: 1 },
  };
  function cartoon(l) {
    const back = l.g === 'f' ? `<path d="M26 50 Q22 18 50 18 Q78 18 74 50 L77 80 Q64 83 62 70 L38 70 Q36 83 23 80Z" fill="${l.hair}"/>` :
      l.g === 'h' ? `<path d="M25 52 Q24 16 50 16 Q76 16 75 52 Q76 78 50 84 Q24 78 25 52Z" fill="${l.hair}"/>` : '';
    const front = l.g === 'm' ? `<path d="M30.5 45 Q27 20 50 20 Q73 20 69.5 45 Q64 32 50 32 Q36 32 30.5 45Z" fill="${l.hair}"/>` :
      l.g === 'f' ? `<path d="M31 44 Q33 25 50 25 Q67 25 69 44 Q58 34 50 34 Q42 34 31 44Z" fill="${l.hair}"/>` : '';
    const gl = l.gl ? `<g fill="none" stroke="#0E0B16" stroke-width="1.6"><circle cx="42.5" cy="48" r="6"/><circle cx="57.5" cy="48" r="6"/><path d="M48.5 48h3"/></g>` : '';
    const face = l.g === 'h' ? `<ellipse cx="50" cy="48" rx="15.5" ry="19" fill="${l.skin}"/>` : `<ellipse cx="50" cy="47" rx="19" ry="22" fill="${l.skin}"/>`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#EFE7FF"/><path d="M14 100Q14 73 50 73Q86 73 86 100Z" fill="${l.shirt}"/><rect x="44" y="62" width="12" height="15" rx="4" fill="${l.skin}" opacity=".9"/>${back}${face}${l.g === 'h' ? '' : `<circle cx="31" cy="48" r="3.4" fill="${l.skin}"/><circle cx="69" cy="48" r="3.4" fill="${l.skin}"/>`}${front}<circle cx="43" cy="49" r="2.1" fill="#0E0B16"/><circle cx="57" cy="49" r="2.1" fill="#0E0B16"/>${gl}<path d="M44.5 58 Q50 63 55.5 58" fill="none" stroke="#7A3B2E" stroke-width="2" stroke-linecap="round"/><circle cx="38" cy="56" r="3" fill="#FF8FA3" opacity=".35"/><circle cx="62" cy="56" r="3" fill="#FF8FA3" opacity=".35"/></svg>`;
  }
  /* YouTube: লিংক থেকে আইডি, থাম্বনেল ও ক্লিক-করলে-চলা প্লেয়ার */
  const ytId = u => { const m = String(u || '').trim().match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/); return m ? m[1] : ''; };
  const player = (url, thumb, title) => {
    const id = ytId(url);
    if (!id) return thumb ? `<div class="vp vp-img"><img src="${thumb}" alt="${esc(title || '')}"></div>` : '';
    return `<div class="vp" data-act="ytplay" data-yt="${id}" role="button" tabindex="0" aria-label="${esc(title || 'Play video')}"><img src="${thumb || 'https://img.youtube.com/vi/' + id + '/hqdefault.jpg'}" alt="" loading="lazy" onerror="this.style.display='none'"><span class="vp-b">${ic('play')}</span>${title ? `<span class="vp-t">${esc(title)}</span>` : ''}</div>`;
  };
  /* a video that is playing shrinks into a small player in the bottom-left corner while the page is scrolled past it (× closes it); back in view it returns to its place */
  function miniVideo(slot) {
    const vp = slot.querySelector('.vp-on'); if (!vp || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(es => {
      if (!slot.isConnected) { io.disconnect(); return; }
      const e = es[es.length - 1], gone = !e.isIntersecting && e.boundingClientRect.top < 0;
      vp.classList.toggle('vp-mini', gone);
      /* right under the sticky header, whatever its height on this screen */
      if (gone) { /* under the header and under the page's own sticky tab bar when that is stuck to the top */
        const hd = document.querySelector('.hd'), tb = document.querySelector('.sticky-tabs'); let top = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0; if (tb && tb.offsetHeight) top = Math.max(top, (parseFloat(getComputedStyle(tb).top) || 0) + tb.offsetHeight);   /* where the tab bar ends once it is stuck */
        vp.style.setProperty('--mini-top', (Math.round(top) + 10) + 'px'); } else vp.style.removeProperty('--mini-top');
    }, { threshold: 0.15 });
    io.observe(slot);
    vp.querySelector('.vp-x').addEventListener('click', ev => { ev.stopPropagation(); io.disconnect(); vp.remove(); slot.style.display = 'none'; });
  }
  /* পেমেন্ট রিসিট: চেকআউটের পরে ডাউনলোড (প্রিন্ট → Save as PDF) */
  let LASTRC = null;
  const fv = (f, n) => (f && f.elements && f.elements[n] ? f.elements[n].value.trim() : '');
  const mkRc = (f, oid, lines, amount) => { LASTRC = { heading: t('rc_title'), no: oid, date: new Date().toISOString().slice(0, 10), lines: [[t('f_name'), fv(f, 'en_name')], [t('f_phone'), fv(f, 'en_phone')], [t('f_email'), fv(f, 'en_email')]].filter(x => x[1]).concat(lines, [[t('rc_method'), t('rc_cash')]]), amount, status: t('ck_status'), note: t('rc_note') }; };
  const avatar = (tc, size = 44) => tc.photo
    ? `<span class="av av-img av-photo" style="--s:${size}px" aria-hidden="true"><img src="${tc.photo}" alt="" referrerpolicy="no-referrer"></span>`
    : LOOK[tc.id]
    ? `<span class="av av-img" style="--s:${size}px" aria-hidden="true">${cartoon(LOOK[tc.id])}</span>`
    : `<span class="av" style="--s:${size}px;--c:${tc.color}" aria-hidden="true">${esc(initials(tc.n))}</span>`;

  /* ---------- filter state ---------- */
  const startPrice = (c, fmt) => {
    const pr = pricingFor(c); const f = fmt && fmt !== 'all' && c.formats.includes(fmt) ? fmt : c.formats[0];
    return pr[f] ? pr[f].fullD : pr[c.formats[0]].fullD;
  };
  const calcMax = () => { const p = COURSES.flatMap(c => c.formats.map(f => (pricingFor(c)[f] || { fullD: 0 }).fullD)); return p.length ? Math.ceil(Math.max(...p) / 500) * 500 : 0; };
  let MAXP = calcMax();
  const F0 = { q: '', program: 'all', subject: 'all', medium: 'all', kind: 'all', format: 'all', teacher: 'all', max: MAXP, sort: 'rec' };
  let F = Object.assign({}, F0);
  /* the live catalog arrives after this file loads (js/catalog-live.js): refresh the price slider's top value */
  if (window.CHCAT) CHCAT.hooks.push(() => { MAXP = calcMax(); F0.max = MAXP; F.max = MAXP; });
  let TF = { q: '', inst: 'all', subject: 'all' };

  /* #courses-intro: the course list showing only courses whose mentor offers a free intro class (linked from the student portal) */
  const hasIntro = c => !!((teacherOf(c) || {}).demo);
  const introOnly = () => { const r = route(); return r.name === 'courses' && !!r.intro; };
  function matchesQ(c, q) {
    if (!q) return true; q = q.toLowerCase().trim();
    const tc = teacherOf(c), p = progOf(c), s = byId(SUBJECTS, c.subject);
    return [c.title.bn, c.title.en, tc.n.bn, tc.n.en, p.bn, p.en, p.s.bn, p.s.en, s.bn, s.en].concat(subsOf(c).slice(1).map(x => { const e = byId(SUBJECTS, x) || {}; return (e.bn || '') + ' ' + (e.en || ''); })).join(' ').toLowerCase().includes(q);
  }
  function filtered() {
    let l = liveCourses().filter(c =>
      matchesQ(c, F.q) &&
      (F.program === 'all' || c.program === F.program) &&
      (F.subject === 'all' || subsOf(c).includes(F.subject)) &&
      (F.medium === 'all' || (c.medium || 'bangla') === F.medium) &&
      (F.kind === 'all' || c.kind === F.kind) &&
      (F.format === 'all' || c.formats.includes(F.format)) &&
      (F.teacher === 'all' || c.teacher === F.teacher) &&
      (!introOnly() || hasIntro(c)) &&
      startPrice(c, F.format) <= F.max);
    const s = F.sort, PR = progRankMap(), pr = c => (c.program in PR ? PR[c.program] : 999);
    l.sort((a, b) => {
      if (s === 'pa') return startPrice(a, F.format) - startPrice(b, F.format);
      if (s === 'pd') return startPrice(b, F.format) - startPrice(a, F.format);
      if (s === 'rt') return b.rating - a.rating;
      if (s === 'dt') return a.start.localeCompare(b.start);
      /* the default order follows the program list (cadet college first), then featured, then the most enrolled */
      return (pr(a) - pr(b)) || (b.featured - a.featured) || (b.enrolled - a.enrolled);
    });
    return l;
  }
  const isFiltered = () => Object.keys(F0).some(k => k !== 'sort' && F[k] !== F0[k]);

  /* ---------- small components ---------- */
  const kindTag = c => `<span class="tag ${c.kind === 'crash' ? 'tag-p' : ''}">${t(c.kind === 'crash' ? 'crash' : 'regular')}</span>`;
  const MEDIUMS = { bangla: ['বাংলা ভার্সন', 'Bangla version'], english: ['ইংলিশ ভার্সন', 'English version'], em: ['ইংলিশ মিডিয়াম', 'English medium'] };
  const mediumLabel = c => { const m = MEDIUMS[c.medium || 'bangla'] || MEDIUMS.bangla; return lang === 'bn' ? m[0] : m[1]; };
  const mediumTag = c => `<span class="tag tag-med">${esc(mediumLabel(c))}</span>`;
  /* program/subject display name: a teacher's custom "Other" text when they chose Others, else the catalog name */
  const progName = c => (c.program === 'other' && c.programOther) ? c.programOther : L(progOf(c));
  /* a course has one main subject and may name up to two more (subjectsMore): every one is shown and every one is found by the filter */
  const subsOf = c => [c.subject].concat((Array.isArray(c.subjectsMore) ? c.subjectsMore : []).filter(x => x && x !== c.subject && byId(SUBJECTS, x))).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3);
  const subName = c => [(c.subject === 'other' && c.subjectOther) ? c.subjectOther : L(byId(SUBJECTS, c.subject) || { bn: '', en: '' })].concat(subsOf(c).slice(1).map(x => L(byId(SUBJECTS, x)))).filter(Boolean).join(', ');
  const schedule = c => {
    const sl = c.slots || {}, s2 = c.slots2 || {}, f12 = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); const h = m ? +m[1] : 0; return m ? ((h % 12) || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM') : ''; };
    if (c.days.some(d => sl[d])) return c.days.map(d => L(DAYS[d]) + (sl[d] ? ' ' + f12(sl[d]) : '') + (s2[d] ? ' & ' + f12(s2[d]) : '')).join(' · ');
    return c.days.map(d => L(DAYS[d])).join(' · ') + ' · ' + L(c.time);
  };

  const fmtTag = c => c.formats[0] === 'one' ? `<span class="tag tag-one">${t('fmt_tag_one')}</span>` : `<span class="tag tag-grp">${esc(ctName(c.formats[0]))}</span>`;
  /* order summary picture: the course's own thumbnail, otherwise the same artwork the course card uses */
  const ckImg = c => (c.thumb ? `<img class="cc-thumb" src="${c.thumb}" alt="" loading="lazy" decoding="async">` : courseArt(c.program));
  function courseCard(c) {
    const tc = teacherOf(c), pr = pricingFor(c), prog = progOf(c), sub = byId(SUBJECTS, c.subject);
    /* a course is taught one way — 1-to-1 or in a batch — so the card shows that one price.
       (An old course saved with both types shows its first, the one it was created as.) */
    const f0 = c.formats[0], gf = f0 !== 'one' ? f0 : null, g = gf ? pr[gf] : null, one = f0 === 'one' ? pr.one : null;
    const seats = g ? Math.max(0, c.seats) : null;
    return `<article class="cc" style="--cc:${progColor(c.program)}">
      <a class="cc-top${c.thumb ? ' has-thumb' : ''}" href="${chCoursePath(c)}" aria-label="${esc(L(c.title))}">
        ${c.thumb ? `<img class="cc-thumb" src="${c.thumb}" alt="" loading="lazy" decoding="async">` : courseArt(c.program)}<span class="cc-shade"></span>
        <span class="cc-code">${esc(prog.code)}</span>
        <span class="cc-prog">${esc(c.program === 'other' && c.programOther ? c.programOther : L(prog.s))}</span>
        ${c.featured ? `<span class="cc-feat">${t('featured')}</span>` : ''}
        <span class="cc-emb">${subjArt(c.subject)}${c.kind === 'crash' ? '<i class="cc-bolt">⚡</i>' : ''}</span>
      </a>
      <div class="cc-body">
        <div class="tags">${fmtTag(c)}${kindTag(c)}${mediumTag(c)}<span class="tag">${esc(subName(c))}</span></div>
        <h3 class="cc-title"><a href="${chCoursePath(c)}">${esc(L(c.title))}</a></h3>
        <a class="cc-teacher" href="${chMentorPath(tc)}">${avatar(tc, 30)}<span><b>${esc(L(tc.n))}${flagMark(tc)}</b><small>${esc(instOf(tc))}</small></span></a>
        <ul class="meta">
          <li>${ic('calendar')}${num(c.cpw)} ${t('cls_week')}</li>
          <li>${ic('clock')}${num(c.weeks)} ${t('weeks')}</li>
          <li>${rateN(c.rating, c.reviews)}</li>
        </ul>
        <p class="cc-start">${ic('play')}${t(g ? 'starts' : 'starts_one')} <b>${fdate(c.start)}</b>${seats != null ? ` · <span class="${seats <= 3 ? 'warn' : ''}">${t('seats_left')} ${num(seats)}/${num(ctSeats(gf))}</span>` : ''}</p>
        <div class="cc-price">
          ${g ? `<div><small>${esc(ctName(gf))}</small>${fromPrice(c, gf)}</div>` : ''}
          ${one ? `<div><small>${esc(ctName('one'))}</small>${fromPrice(c, 'one')}</div>` : ''}
        </div>
        <a class="btn btn-p btn-block" href="${chCoursePath(c)}">${t('details')}${ic('arrow')}</a>
      </div>
    </article>`;
  }

  function teacherCard(tc) {
    const cs = liveCourses().filter(c => c.teacher === tc.id);
    return `<article class="tcard">
      <a href="${chMentorPath(tc)}" class="tc-head">${avatar(tc, 64)}
        <span><h3>${esc(L(tc.n))}${flagMark(tc)}</h3>${instList(tc).concat(cadetOnly() ? cadetCollegesOf(tc).filter(c => !instList(tc).some(v => v.toLowerCase() === c.toLowerCase())) : []).map(x => `<small class="tc-inst">${esc(x)}</small>`).join('')}</span></a>
      ${[L(tc.dept), L(tc.yr)].filter(Boolean).length ? `<p class="tc-dept">${esc([L(tc.dept), L(tc.yr)].filter(Boolean).join(' · '))}</p>` : ''}
      <ul class="meta">
        <li>${rateN(tc.rating, tc.reviews)}</li>
        <li>${ic('users')}${num(tc.stu)} ${t('students')}</li>
        <li>${ic('book')}${cs.length ? num(cs.length) + ' ' + t('courses_n') : (lang === 'bn' ? 'কোর্স শিগগিরই' : 'Course coming soon')}</li>
      </ul>
      <div class="vbadges">${verBadges(tc, true)}</div>
      <a class="btn btn-o btn-block" href="${chMentorPath(tc)}">${t('view_profile')}</a>
    </article>`;
  }

  /* the free intro (demo) class band: brand colour, white words, an icon and one white button. On the course page (after the schedule) and on the mentor's profile; only when the mentor offers intro classes. */
  const introBand = (tc, cid) => !tc || !tc.demo ? '' : `<div class="intro-band"><span class="ib-ic">${ic('video')}</span><div class="ib-t"><b>${lang === 'bn' ? 'ফ্রি ইন্ট্রো ক্লাস বুক করুন' : 'Book a free intro class'}</b><small>${lang === 'bn' ? 'ভর্তির আগে মেন্টরের সাথে ১৫ মিনিটের একটি লাইভ ক্লাস করে দেখুন। সম্পূর্ণ ফ্রি।' : 'Meet the mentor in a short live class before you enrol. Completely free.'}</small></div><button type="button" class="btn ib-btn" data-demo="${esc(tc.id)}"${cid ? ` data-demo-course="${esc(cid)}"` : ''}>${ic('calendar')}${lang === 'bn' ? 'ইন্ট্রো ক্লাস বুক করুন' : 'Book intro class'}</button></div>`;
  /* a small red tag with white letters beside a Flagship Mentor's name (the admin gave this mentor a 10% company share); English in both languages */
  const flagMark = tc => tc && tc.flagship ? ' <em class="flag-m" title="Flagship Mentor">Flagship Mentor</em>' : '';
  function verBadges(tc, compact) {
    const b = tc.badges;
    const it = (ok, k, icn) => `<span class="vg ${ok ? 'ok' : 'wait'}" title="${t(k)}${ok ? '' : ' · ' + t('pending')}"><span class="vg-c">${ic(ok ? icn : 'clock')}${ok ? `<i>${ic('check')}</i>` : ''}</span><small>${t(k)}</small></span>`;
    return it(b.id, 'v_id', 'user') + it(b.pay, 'v_pay', 'award') + it(b.doc, 'v_doc', 'file');
  }

  const sec = (cls, head, body) => `<section class="sec ${cls || ''}"><div class="wrap">${head || ''}${body}</div></section>`;
  const sechead = (title, sub, extra = '') => `<header class="sec-h"><div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${extra}</header>`;
  const pagehead = (title, sub, crumbs) => `<div class="phead"><div class="wrap"><nav class="crumbs" aria-label="breadcrumb"><a href="#home">${t('nav_home')}</a>${crumbs || ''}</nav><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div></div>`;

  /* ---------- header / footer ---------- */
  const logoH = () => `<a class="logo" href="#home" aria-label="${esc(sname())}"><img src="${BR().logo || 'img/logo.png'}" alt="${esc(sname())}" width="400" height="120"></a>`;
  const navOn = k => !SITE.data.nav.hidden[k];
  const siteBar = () => { const b = SITE.data.bar, tx = (b.text && (b.text[lang] || b.text.bn || b.text.en)) || ''; return b.on && tx ? `<div class="site-bar" style="background:${esc(b.bg || '#8C52FF')}">${b.link ? `<a href="${esc(b.link)}">${esc(tx)}</a>` : `<span>${esc(tx)}</span>`}</div>` : ''; };
  let menuOpen = false;

  /* logged-in (Supabase) user: name + Log out instead of "Log in" */
  const authUser = () => (window.CHAUTH && CHAUTH.user) || null;
  const homeHash = (land) => (window.CHAUTH && CHAUTH.home ? CHAUTH.home(land) : '#s-home');
  const roleReady = () => !window.CHAUTH || !CHAUTH.user || CHAUTH.roleLoaded;
  /* ---------- the profile menu (avatar + dropdown), used by the site header AND every portal top bar ----------
     CHUM.html(name, email, size) draws the button; the dropdown opens on click (data-act="umenu") and closes when
     the user clicks anywhere else. Links depend on the signed-in role: a student and a teacher get their own
     profile and course pages; an admin / institution account gets the dashboard only. */
  let userMenu = false;
  const umLinks = () => {
    const L = (window.CHAUTH && CHAUTH.letter && CHAUTH.letter()) || null, out = [];
    if (L === 's' || L === 't') {
      out.push(['#' + L + '-profile', lang === 'bn' ? 'আমার প্রোফাইল' : 'My profile', 'user']);
      out.push(['#' + L + '-courses', lang === 'bn' ? 'আমার কোর্স' : 'My courses', 'book']);
    }
    out.push([homeHash(), lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard', 'home']);
    if (window.CHAUTH && CHAUTH.canSwitch && CHAUTH.canSwitch()) out.push(['@switch', L === 't' ? (lang === 'bn' ? 'স্টুডেন্ট হিসেবে সুইচ করুন' : 'Switch as a student') : (lang === 'bn' ? 'মেন্টর প্রোফাইলে ফিরুন' : 'Switch to mentor'), 'users']);
    return out;
  };
  window.CHUM = {
    html(name, email, size) {
      const full = String(name || email || '').trim();
      const first = full.split(' ')[0] || (lang === 'bn' ? 'অ্যাকাউন্ট' : 'Account');
      const ltr = (full || 'U').charAt(0).toUpperCase();
      const pic = (window.CHAUTH && CHAUTH.photo && CHAUTH.photo()) || '';
      const RL = { s: ['স্টুডেন্ট', 'Student'], t: ['মেন্টর', 'Mentor'], a: ['অ্যাডমিন', 'Admin'], i: ['প্রতিষ্ঠান', 'Institution'] }[(window.CHAUTH && CHAUTH.letter && CHAUTH.letter()) || ''];
      const role = RL ? RL[lang === 'bn' ? 0 : 1] : '';
      const face = pic ? `<img class="av av-img" style="--s:${+size || 32}px" src="${esc(pic)}" alt="" referrerpolicy="no-referrer">` : `<span class="av" style="--s:${+size || 32}px;--c:#8C52FF">${esc(ltr)}</span>`;
      return `<div class="umw" data-n="${esc(full)}" data-e="${esc(email || '')}" data-s="${+size || 32}">
        <button type="button" class="um-btn" data-act="umenu" aria-haspopup="true" aria-expanded="${userMenu}" title="${esc(email || '')}">${face}<span class="um-id"><b>${esc(first)}</b>${role ? `<small class="um-role">${esc(role)}</small>` : ''}</span></button>
        ${userMenu ? `<div class="um-pop" role="menu">
          <div class="um-head"><b>${esc(full)}</b>${email ? `<small>${esc(email)}</small>` : ''}</div>
          ${umLinks().map(([h, l, i]) => h === '@switch' ? `<button type="button" role="menuitem" data-act="switchacct">${ic(i)}<span>${l}</span></button>` : `<a href="${h}" role="menuitem">${ic(i)}<span>${l}</span></a>`).join('')}
          <button type="button" role="menuitem" data-act="logout">${ic('right')}<span>${lang === 'bn' ? 'লগআউট' : 'Log out'}</span></button>
        </div>` : ''}
      </div>`;
    },
    /* redraw just the menu in place (no full page render, so the portals keep their scroll position) */
    paint(el) { const w = el && el.closest('.umw'); if (w) w.outerHTML = CHUM.html(w.dataset.n, w.dataset.e, w.dataset.s); },
    close() { if (!userMenu) return; userMenu = false; $$('.umw .um-pop').forEach(p => p.remove()); $$('.umw .um-btn').forEach(b => b.setAttribute('aria-expanded', 'false')); },
  };
  const authNav = act => { const u = authUser(); return u ? CHUM.html(u.name, u.email, 30) : `<a class="btn btn-o btn-sm" href="#login"${act('login')}>${t('login')}</a>`; };
  /* checkout: prefill name/email for logged-in users (never overwrites what the user already typed) */
  function prefillAuth() {
    const u = authUser(); if (!u) return;
    [['en_name', u.name], ['en_email', u.email], ['c_name', u.name], ['c_email', u.email], ['fullName', u.name]].forEach(([n, v]) => { $$(`#app [name="${n}"], #modal [name="${n}"]`).forEach(el => { if (v && !el.value) el.value = v; }); });
    if (u.phone) {
      const sp = splitPhone(u.phone);
      ['en_phone', 'c_phone', 'phone'].forEach(n => { $$(`#app [name="${n}"], #modal [name="${n}"]`).forEach(inp => {
        if (inp.value) return;
        inp.value = sp ? sp.local : u.phone;
        const sel = inp.form && inp.form.elements[n + '_cc']; if (sel && sp) sel.value = sp.iso;
      }); });
    }
  }

  /* After a Google sign-in a student/teacher with no phone on file is asked once for their name + phone (CHAUTH.needProfile). */
  let profileShown = false;
  function profileModal() {
    const u = authUser() || {}; const sp = u.phone ? splitPhone(u.phone) : null;
    /* the mobile number is required for every account, so this form cannot be closed or skipped */
    openModal(`<div class="m-head"><h3>${t('pf_title')}</h3><p class="soft">${t('pf_sub')}</p></div>
      <form data-form="profile" novalidate class="pf-form">
        ${fld({ name: 'pf_name', label: t('f_name'), req: true, auto: 'name' })}
        ${phoneFld({ name: 'pf_phone', label: t('f_phone'), req: true, cc: sp ? sp.iso : 'BD' })}
        <p class="mute sm">${lang === 'bn' ? 'মোবাইল নম্বর ছাড়া পোর্টাল, কোর্স কেনা বা মেন্টর আবেদন চালু হবে না।' : 'Without a mobile number the portal, checkout and mentor application stay closed.'}</p>
        <button class="btn btn-p btn-block" type="submit">${t('pf_save')}</button>
        <p class="mute sm center"><button type="button" class="lnk" data-act="logout">${lang === 'bn' ? 'অন্য অ্যাকাউন্টে লগইন করুন' : 'Sign in with a different account'}</button></p>
      </form>`, 'm-prof', true);
    const nmEl = $('#pf_name'); if (nmEl && u.name && !nmEl.value) nmEl.value = u.name;
    if (sp) { const pEl = $('#pf_phone'); if (pEl) pEl.value = sp.local; }
  }
  async function profileSubmit(f) {
    const errs = {}, nm = fv(f, 'pf_name'), pr = readPhone(f, 'pf_phone');
    if (nm.length < 2) errs.pf_name = t('e_req');
    if (!pr.ok) errs.pf_phone = t('e_phone');
    showErrors(f, errs); if (Object.keys(errs).length) return;
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true; const lbl = btn.innerHTML; btn.textContent = t('pf_saving');
    const res = window.CHAUTH ? await CHAUTH.saveProfile(nm, pr.value) : { ok: false };
    if (!res.ok) { btn.disabled = false; btn.innerHTML = lbl; const e = $('#e-pf_phone'); if (e) e.textContent = t('pf_err'); return; }
    closeModal(true); prefillAuth(); render(true); CHOK(t('pf_done'), { title: lang === 'bn' ? 'প্রোফাইল সেভ হয়েছে' : 'Profile saved' });
  }
  /* The mobile number is mandatory, so this prompt comes back on every page until it is filled in — it is the gate
     that keeps the portal, checkout and the teacher application closed for an account without a phone number. */
  /* Someone who pressed "Log in with Google" on the teacher page came to apply. Once they are back and signed in,
     scroll them to the application form instead of leaving them at the top. The flag is set in js/supabase-auth.js
     and used once; while the mandatory phone pop-up is still open the flag is kept, so the scroll happens after. */
  function goToApplyForm() {
    try {
      if (localStorage.getItem('chaatro_goform') !== '1') return;
      if (route().name !== 'become-teacher' || !authUser()) return;
      const m = $('#modal'); if (m && m.classList.contains('m-lock')) return;   /* phone gate still open: wait */
      localStorage.removeItem('chaatro_goform');
      setTimeout(() => { const c = $('#apply'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
    } catch (e) {}
  }
  function maybeProfilePrompt() {
    if (!window.CHAUTH) return;
    if (!CHAUTH.user) { profileShown = false; closeModal(true); return; }
    const r = route(); if (r.name === 'login' || r.name === 'signup' || (r.name === 'authcb' && !CHAUTH.pending)) return;   /* back from Google ("Please wait"): the phone pop-up may show here, before the destination opens */
    /* the purchase pages are the exception: the buyer types their name and mobile number in the order form itself,
       and the server saves that number on the account, so no separate pop-up is shown there */
    if (r.name === 'checkout' || r.name === 'bpay' || r.name === 'epsres') { const m = $('#modal'); if (m && m.classList.contains('m-lock')) closeModal(true); return; }
    if (!CHAUTH.needProfile) { profileShown = false; const m = $('#modal'); if (m && m.classList.contains('m-lock')) closeModal(true); return; }
    profileShown = true; profileModal();
  }
  /* "My Courses" in the top menu is for a signed-in student or mentor only, and opens that person's own course page
     (a student: the courses they enrolled in; a mentor: the courses they teach). A visitor, an admin and an
     institution account have no such page, so they do not see it. It appears once the role is known. */
  /* Someone who signed in to become a mentor and has not sent the application yet (CHAUTH.wantsApply) must be able to get back to
     the form from anywhere: the menu shows "Mentor application" in place of "My Courses", the purple button stays, and a thin bar
     sits on top of every other page. All of it disappears by itself once the application is sent. */
  const applying = () => !!(window.CHAUTH && CHAUTH.wantsApply && CHAUTH.wantsApply());
  const applyBar = r => (applying() && r && r.name !== 'become-teacher' ? `<div class="site-bar apply-bar" style="background:#15101f"><a href="#become-teacher">${lang === 'bn' ? 'আপনার মেন্টর আবেদন এখনো জমা হয়নি। আবেদন ফর্মে যান →' : 'Your mentor application is not submitted yet. Go to the application form →'}</a></div>` : '');
  const myCoursesLink = () => {
    if (applying()) return `<a href="#become-teacher">${lang === 'bn' ? 'মেন্টর আবেদন' : 'Mentor application'}</a>`;
    const l = authUser() && CHAUTH.letter ? CHAUTH.letter() : null;
    return l === 's' || l === 't' ? `<a href="#${l}-courses">${t('nav_mycourses')}</a>` : '';
  };
  function header(r) {
    const act = n => (r.name === n || (n === 'courses' && r.name === 'course') || (n === 'teachers' && r.name === 'teacher') || (n === 'blog' && r.name === 'post') || (n === 'webinars' && r.name === 'webinar')) ? ' aria-current="page"' : '';
    return `${siteBar()}${applyBar(r)}<div class="wrap hd-in">
      ${logoH()}
      <nav class="nav ${menuOpen ? 'open' : ''}" id="nav" aria-label="main">
        ${navOn('home') ? `<a href="#home"${act('home')}>${t('nav_home')}</a>` : ''}${navOn('courses') ? `<a href="/courses"${act('courses')}>${t('nav_courses')}</a>` : ''}${navOn('teachers') ? `<a href="/mentors"${act('teachers')}>${t('nav_teachers')}</a>` : ''}${navOn('blog') ? `<a href="/blog"${act('blog')}>${t('nav_blog')}</a>` : ''}<a href="/webinars"${act('webinars')}>${t('nav_webinars')}</a>${myCoursesLink()}
        <div class="nav-end">
          ${authNav(act)}
          ${(navOn('become') && !authUser()) || applying() ? `<a class="btn btn-p btn-sm becomet" href="#become-teacher"${act('become-teacher')}>${ic('award')}${applying() ? (lang === 'bn' ? 'আবেদন সম্পূর্ণ করুন' : 'Complete application') : t('nav_become')}</a>` : ''}
        </div>
      </nav>
      <div class="hd-tools">
        <button class="lang" data-act="lang" aria-label="${t('lang_label')}">${ic('globe')}<span>${lang === 'bn' ? 'EN' : 'বাংলা'}</span></button>
        <button class="burger" data-act="menu" aria-expanded="${menuOpen}" aria-controls="nav" aria-label="${t('menu')}">${ic(menuOpen ? 'close' : 'menu')}</button>
      </div>
    </div>`;
  }

  /* The office address and phone are shown on the Contact page only; the footer keeps just the e-mail. */
  function footer() {
    const lk = (h, k) => `<a href="${/^(about|faq|contact|how-it-works|blog|webinars)$/.test(h) ? '/' + h : '#' + h}">${t(k)}</a>`;
    return `<div class="wrap">
      <div class="ft-top"><a class="logo" href="#home" aria-label="${esc(sname())}"><img src="${BR().logoFooter || BR().logo || 'img/logo-footer.png'}" alt="${esc(sname())}" width="800" height="240"></a><p>${t('ft_short')}</p></div>
      <nav class="ft-links" aria-label="footer"><a href="/cadet-college-admission">${t('nav_cadet')}</a>${lk('about', 'nav_about')}${lk('how-it-works', 'nav_how')}${lk('blog', 'nav_blog')}${lk('webinars', 'nav_webinars')}${lk('faq', 'nav_faq')}${lk('become-teacher', 'nav_become')}<a href="#institution-onboard">${lang === 'bn' ? 'ইনস্টিটিউশন হিসেবে অনবোর্ড হন' : 'Onboard as an institution'}</a>${lk('contact', 'nav_contact')}</nav>
      <nav class="ft-pol" aria-label="policies">${polOrder().map(s => `<a href="/policies/${s}">${esc(polTitle(s))}</a>`).join('')}</nav>
      <div class="ft-contact">
        <h3>${t('ft_reach')}</h3>
        <ul>
          <li>${ic('mail')}<a href="mailto:${esc(t('ft_email'))}">${esc(t('ft_email'))}</a></li>
        </ul>
      </div>
      <div class="ft-pay"><picture>
        <source media="(min-width: 900px)" srcset="img/pay-eps-dark.webp" type="image/webp">
        <source media="(min-width: 900px)" srcset="img/pay-eps-dark.png">
        <source srcset="img/pay-eps-dark-m.webp" type="image/webp">
        <img src="img/pay-eps-dark-m.png" alt="${lang === 'bn' ? 'ভিসা, মাস্টারকার্ড, বিকাশ-সহ সব মাধ্যমে পেমেন্ট করুন — EPS দ্বারা যাচাইকৃত' : 'Pay with Visa, Mastercard, mobile wallets and more. Verified by EPS.'}" width="1100" height="190" loading="lazy" decoding="async">
      </picture></div>
      <nav class="ft-eps" aria-label="payment policies">${(window.EPS_POLICIES || []).map(s => `<a href="/policies/${s}">${esc(polTitle(s))}</a>`).join('')}${lk('faq', 'nav_faq')}${lk('contact', 'nav_contact')}</nav>
      <p class="ft-aff"><a href="#become-affiliate">${lang === 'bn' ? 'অ্যাফিলিয়েট পার্টনার হোন' : 'Become an affiliate partner'}</a>${window.CHPROOPEN ? ` <span aria-hidden="true">·</span> <a href="#become-professional">${lang === 'bn' ? 'প্রফেশনাল হিসেবে যোগ দিন' : 'Become a professional'}</a>` : ''}</p>
      <div class="ft-bot"><span>${BR().copyright ? esc(BR().copyright) : `© ${num(2026)} ${esc(sname())} · ${t('ft_rights')}`}</span>${footSocial()}</div>
    </div>`;
  }
  /* footer social icons (set in admin > Website settings), right of the copyright line; only the filled ones, https only */
  const FS_ICO = {
    facebook: '<path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/>',
    whatsapp: '<path d="M12 3.2a8.7 8.7 0 00-7.5 13.1L3.2 20.8l4.6-1.2A8.7 8.7 0 1012 3.2zm0 1.6a7.1 7.1 0 11-3.7 13.2l-.3-.2-2.1.6.6-2-.2-.3A7.1 7.1 0 0112 4.8zM9 8.4c-.2 0-.5.1-.7.4-.3.3-.9 1-.9 2.2s.9 2.5 1 2.6c.1.2 1.8 2.8 4.4 3.8 2.2.8 2.6.6 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2-.1-.1-.2-.2-.5-.3l-1.5-.7c-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1-.8-.4-1.6-.9-2.3-1.6-.6-.6-1-1.2-1.2-1.5-.1-.2 0-.3.1-.4l.4-.5c.1-.1.2-.3.2-.4.1-.1 0-.3 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4z"/>',
    tiktok: '<path d="M16.6 3h-3v11.6a2.6 2.6 0 11-2.6-2.6c.3 0 .5 0 .8.1V9a5.6 5.6 0 105.8 5.6V8.8a7 7 0 004 1.3V7.1a4 4 0 01-4-4.1z"/>',
    linkedin: '<path d="M6.9 9.2H4V20h2.9zM5.5 4a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zM20 20v-5.9c0-2.9-1.5-4.2-3.6-4.2-1.6 0-2.4.9-2.8 1.5V9.2h-2.9V20h2.9v-6c0-1.6.8-2.4 1.9-2.4 1.1 0 1.7.8 1.7 2.4V20z"/>',
    instagram: '<path d="M12 7.3A4.7 4.7 0 1016.7 12 4.7 4.7 0 0012 7.3zm0 7.7a3 3 0 113-3 3 3 0 01-3 3zM17 6a1.1 1.1 0 101.1 1.1A1.1 1.1 0 0017 6z"/><path d="M16 2H8a6 6 0 00-6 6v8a6 6 0 006 6h8a6 6 0 006-6V8a6 6 0 00-6-6zm4 14a4 4 0 01-4 4H8a4 4 0 01-4-4V8a4 4 0 014-4h8a4 4 0 014 4z"/>',
  };
  const FS_NAME = { facebook: 'Facebook', whatsapp: 'WhatsApp', tiktok: 'TikTok', linkedin: 'LinkedIn', instagram: 'Instagram' };
  function footSocial() {
    const so = BR().social || {}, list = Object.keys(FS_ICO).filter(k => typeof so[k] === 'string' && /^https:\/\//i.test(so[k]));
    if (!list.length) return '';
    return `<span class="ft-soc">${list.map(k => `<a href="${esc(so[k])}" target="_blank" rel="noopener noreferrer" aria-label="${FS_NAME[k]}" title="${FS_NAME[k]}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">${FS_ICO[k]}</svg></a>`).join('')}</span>`;
  }

  /* ---------- filter bar ---------- */
  /* an option may carry a 3rd value (a group heading): options with the same heading are listed together under it */
  function sel(name, label, opts, val) {
    const one = o => `<option value="${o[0]}"${String(o[0]) === String(val) ? ' selected' : ''}>${esc(o[1])}</option>`;
    let html = '', i = 0;
    while (i < opts.length) {
      const g = opts[i][2];
      if (!g) { html += one(opts[i++]); continue; }
      let grp = ''; while (i < opts.length && opts[i][2] === g) grp += one(opts[i++]);
      html += `<optgroup label="${esc(g)}">${grp}</optgroup>`;
    }
    return `<label class="sel" for="f-${name}"><span>${label}</span><select id="f-${name}" data-f="${name}">${html}</select></label>`;
  }
  /* the subject filter: "All", then school/college subjects, then skills, each under its heading (busiest first inside a heading) */
  const SUBJ_FILTER = () => {
    const all = subjOrder(), skill = s => s.grp === 'skill', rest = s => !skill(s) && s.id !== 'other' && s.id !== 'combined';
    return [['all', t('all')]].concat(all.filter(rest).map(s => [s.id, L(s), t('grp_acad')]), all.filter(skill).map(s => [s.id, L(s), t('grp_skill')]),
      all.filter(s => s.id === 'combined' || s.id === 'other').map(s => [s.id, L(s)]));
  };
  function chips() {
    const cnt = id => liveCourses().filter(c => c.program === id).length;
    return `<button class="chip" data-pick="program" data-val="all" aria-pressed="${F.program === 'all'}">${t('all')}<em>${num(liveCourses().length)}</em></button>` +
      progOrder().map(p => `<button class="chip" data-pick="program" data-val="${p.id}" aria-pressed="${F.program === p.id}">${esc(L(p.s))}<em>${num(cnt(p.id))}</em></button>`).join('');
  }
  /* the highlighted "Mentor Finder" panel around the search box: the same one on the home page and on the Mentors page */
  const finder = body => `<div class="finder"><header class="fd-h"><span class="fd-e">${ic('search')}${t('finder_e')}</span><h2>${t('home_find_t')}</h2><p>${t('home_find_d')}</p></header>${body}</div>`;
  function filterBar(simple) {
    if (simple) { Object.assign(F, { q: '', kind: 'all', teacher: 'all', sort: 'rec' }); return finder(`<div class="fb fb-s" id="filter" role="search">
      <div class="fb-top"><label class="srch" for="f-q">${ic('search')}<input id="f-q" data-f="q" type="search" value="" placeholder="${t('f_ph')}" aria-label="${t('f_ph')}" autocomplete="off"></label></div>
      <div class="chips" id="chips" role="group" aria-label="${t('f_program')}">${chips()}</div>
      <div class="fb-row">
        ${sel('subject', t('f_subject'), SUBJ_FILTER(), F.subject)}
        ${sel('medium', t('f_medium'), [['all', t('all')]].concat(VERSION_OPTS()), F.medium)}
        ${sel('format', t('f_format'), [['all', t('all')]].concat(CTYPES.filter(x => x.on).map(x => [x.id, L(x)])), F.format)}
        <label class="rng" for="f-max"><span>${t('f_price')} <b id="maxv">${money(F.max)}</b></span><input id="f-max" data-f="max" type="range" min="1500" max="${MAXP}" step="50" value="${F.max}"></label>
      </div>
    </div>`) + `<div class="rhead" aria-live="polite"><b id="rcount"></b><span id="rintro"></span></div>`; }
    return `<div class="fb" id="filter" role="search">
      <div class="fb-top">
        <label class="srch" for="f-q">${ic('search')}<input id="f-q" data-f="q" type="search" value="${esc(F.q)}" placeholder="${t('f_ph')}" autocomplete="off"></label>
        <button class="btn btn-g" data-act="reset">${ic('repeat')}${t('f_reset')}</button>
      </div>
      <div class="chips" id="chips" role="group" aria-label="${t('f_program')}">${chips()}</div>
      <div class="fb-row">
        ${sel('subject', t('f_subject'), SUBJ_FILTER(), F.subject)}
        ${sel('medium', t('f_medium'), [['all', t('all')]].concat(VERSION_OPTS()), F.medium)}
        ${sel('kind', t('f_kind'), [['all', t('all')], ['regular', t('regular')], ['crash', t('crash')]], F.kind)}
        ${sel('format', t('f_format'), [['all', t('all')]].concat(CTYPES.filter(x => x.on).map(x => [x.id, L(x)])), F.format)}
        ${sel('teacher', t('f_teacher'), [['all', t('all')]].concat(pubTeachers().filter(x => liveCourses().some(c => c.teacher === x.id)).map(x => [x.id, L(x.n)])), F.teacher)}
        ${sel('sort', t('f_sort'), [['rec', t('s_rec')], ['pa', t('s_pa')], ['pd', t('s_pd')], ['rt', t('s_rt')], ['dt', t('s_dt')]], F.sort)}
        <label class="rng" for="f-max"><span>${t('f_price')} <b id="maxv">${money(F.max)}</b></span><input id="f-max" data-f="max" type="range" min="1500" max="${MAXP}" step="50" value="${F.max}"></label>
      </div>
    </div>
    <div class="rhead" aria-live="polite"><b id="rcount"></b><span id="rintro"></span></div>`;
  }
  /* The home page shows at most HOME_ROWS rows of courses, whatever the screen fits in a row: on a phone that
     is one card a row, so about six courses; on a laptop three or four a row, so eighteen to twenty-four. The
     column count is read from the grid itself rather than guessed from the width, so it stays right whatever
     the CSS does at any size. Below the grid, "Browse more courses" leads to the full list. */
  const HOME_ROWS = 6;
  const gridCols = box => {
    try {
      const v = getComputedStyle(box).gridTemplateColumns;
      const n = String(v || '').trim().split(/\s+(?![^(]*\))/).filter(x => x && x !== 'none').length;
      if (n >= 1 && n <= 12) return n;
    } catch (e) { /* fall through */ }
    return 1;                      /* unknown: show the fewest, never a wall of cards */
  };
  function results() {
    const list = filtered();
    const rc = $('#rcount'); if (rc) rc.textContent = num(list.length) + ' ' + t('found');
    const ri = $('#rintro'); if (ri) ri.innerHTML = introOnly() ? `<button class="chip" type="button" aria-pressed="true" data-act="nointro" title="${lang === 'bn' ? 'সব কোর্স দেখুন' : 'Show all courses'}">${ic('video')}${lang === 'bn' ? 'শুধু ফ্রি ইন্ট্রো ক্লাস আছে এমন কোর্স' : 'Only courses with a free intro class'} ✕</button>` : '';
    const box = $('#results'); if (!box) return;
    const home = route().name === 'home';
    const cap = home ? HOME_ROWS * gridCols(box) : list.length;
    const shown = list.slice(0, cap);
    box.innerHTML = list.length ? shown.map(courseCard).join('') :
      `<div class="empty"><h3>${t('empty_t')}</h3><p>${t('empty_d')}</p><button class="btn btn-p" data-act="reset">${t('f_reset')}</button></div>`;
    /* the link to the full list is only worth showing when there is more to see */
    const more = $('#rmore'); if (more) more.hidden = !(home && list.length > shown.length);
  }
  /* the number of columns changes when the window is resized or the phone is turned */
  let rsz = null;
  window.addEventListener('resize', () => {
    if (route().name !== 'home') return;
    clearTimeout(rsz); rsz = setTimeout(() => { if (route().name === 'home') results(); }, 150);
  });

  /* ---------- views ---------- */
  /* pic = the picture that ships with the site; the admin panel can still put its own on top of it.
     go  = a plain link for the button; without it the button filters the course list instead. */
  const SLIDES_ALL = [
    { k: 's4', cls: 'sl-4', pic: 'img/slide-s4.webp', prog: 'cadet' },
    { k: 's1', cls: 'sl-1', pic: 'img/slide-s1.webp' },
    { k: 's2', cls: 'sl-2', pic: 'img/slide-s2.webp', go: '#become-teacher' },
    { k: 's3', cls: 'sl-3', pic: 'img/slide-s3.webp' },
  ];
  /* the "become a mentor" slide is for visitors who are not signed in; a signed-in account never sees it */
  const SL = () => SLIDES_ALL.filter(x => !(x.go === '#become-teacher' && authUser() && !applying()));
  const SLIDES = { get length() { return SL().filter(x => !(SITE.data.slides[x.k] || {}).off).length || SL().length; }, filter: f => SL().filter(f), map: f => SL().map(f), find: f => SL().find(f) };
  let slide = 0, timer = null;

  const SART = {
    bangla: ['#FF8A5B', '#FFD6A5', '<path d="M40 150 L120 128 L200 150 L200 70 L120 48 L40 70Z" fill="#fff" opacity=".95"/><path d="M120 48 V128" stroke="#E8590C" stroke-width="3"/><text x="78" y="112" font-size="44" font-weight="600" fill="#E8590C" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">অ</text><text x="162" y="112" font-size="44" font-weight="600" fill="#8C52FF" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">আ</text>'],
    english: ['#5B8CFF', '#C7D9FF', '<rect x="48" y="44" width="144" height="96" rx="12" fill="#fff" opacity=".95"/><text x="96" y="112" font-size="52" font-weight="600" fill="#2F5BE0" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">A</text><text x="146" y="112" font-size="40" font-weight="600" fill="#8C52FF" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">a</text><path d="M168 36 L196 64 L176 74 L158 56Z" fill="#FFC53D"/><path d="M158 56 L176 74 L152 80Z" fill="#0E0B16"/>'],
    gk: ['#22B8A0', '#BFF2E8', '<circle cx="120" cy="92" r="52" fill="#fff" opacity=".95"/><ellipse cx="120" cy="92" rx="22" ry="52" fill="none" stroke="#12907C" stroke-width="3"/><path d="M68 92 H172 M76 66 H164 M76 118 H164" stroke="#12907C" stroke-width="3"/><path d="M96 70 q14 -8 22 4 q-6 14 -20 10z M124 100 q16 -6 22 8 q-8 14 -22 6z" fill="#34C38F"/><rect x="104" y="144" width="32" height="8" rx="4" fill="#0E0B16" opacity=".6"/>'],
    math: ['#9B5CFF', '#DCC8FF', '<rect x="44" y="40" width="152" height="104" rx="12" fill="#fff" opacity=".95"/><text x="76" y="92" font-size="34" font-weight="600" fill="#6B34E0" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">π</text><text x="126" y="92" font-size="30" font-weight="600" fill="#E8590C" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">∑</text><text x="170" y="92" font-size="30" font-weight="600" fill="#12907C" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">√x</text><text x="120" y="128" font-size="26" font-weight="600" fill="#0E0B16" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">x² + y² = r²</text>'],
    combined: ['#FF5BA7', '#FFD0E6', '<rect x="56" y="104" width="128" height="22" rx="5" fill="#8C52FF"/><rect x="68" y="80" width="112" height="22" rx="5" fill="#FFC53D"/><rect x="50" y="56" width="120" height="22" rx="5" fill="#22B8A0"/><rect x="62" y="132" width="116" height="20" rx="5" fill="#2F5BE0"/><path d="M110 56 l10 -22 l10 22z" fill="#fff"/><path d="M96 36 l24 -10 l24 10 l-24 10z" fill="#0E0B16"/>'],
  };
  const subjArt = id => { const sb = byId(SUBJECTS, id); if (sb && sb.thumb) return `<img class="sc-art" src="${esc(sb.thumb)}" alt="" loading="lazy">`; const a = SART[id] || SART.combined; return `<svg class="sc-art" viewBox="0 0 240 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient></defs><rect width="240" height="160" fill="url(#g-${id})"/><circle cx="26" cy="26" r="40" fill="#fff" opacity=".18"/><circle cx="220" cy="150" r="50" fill="#fff" opacity=".15"/>${a[2]}</svg>`; };
  const RLOOK = [
    { g: 'h', skin: '#E3A87C', hair: '#1B1424', shirt: '#8C52FF' }, { g: 'f', skin: '#E8B48A', hair: '#241545', shirt: '#B794FF', gl: 1 },
    { g: 'f', skin: '#D99A6C', hair: '#1B1424', shirt: '#0E0B16' }, { g: 'm', skin: '#E8B48A', hair: '#3A2418', shirt: '#6B34E0' },
    { g: 'f', skin: '#EDBF9A', hair: '#3A2418', shirt: '#8C52FF' }, { g: 'm', skin: '#D99A6C', hair: '#1B1424', shirt: '#17102B', gl: 1 },
    { g: 'f', skin: '#E3A87C', hair: '#6B34E0', shirt: '#4A2BA8' }, { g: 'm', skin: '#E8B48A', hair: '#241545', shirt: '#B794FF' },
  ];
  const scroller = (inner, id) => `<div class="scr" data-scr="${id}"><button class="scr-b l" data-act="scr" data-dir="-1" aria-label="${t('prev')}">${ic('left')}</button><div class="scr-t" tabindex="0">${inner}</div><button class="scr-b r" data-act="scr" data-dir="1" aria-label="${t('next')}">${ic('right')}</button></div>`;

  /* প্রোগ্রাম কার্ডের ইলাস্ট্রেশন */
  const trees = c => `<g fill="${c}"><circle cx="30" cy="212" r="16"/><rect x="28" y="214" width="4" height="22" fill="#4a3b2a"/><circle cx="292" cy="208" r="18"/><rect x="290" y="212" width="4" height="26" fill="#4a3b2a"/></g>`;
  const arches = (wall, dark, n0) => Array.from({ length: n0 }, (_, i) => { const x = 62 + i * (196 / n0), w = 196 / n0 - 8; return `<path d="M${x} 226 V196 a${w / 2} ${w / 2} 0 0 1 ${w} 0 V226Z" fill="${dark}"/>`; }).join('');
  const PSCENE = {
    cadet: () => `<defs><linearGradient id="pg-cadet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B2FD0"/><stop offset=".6" stop-color="#FF9A6B"/><stop offset="1" stop-color="#FFD7A8"/></linearGradient></defs><rect width="320" height="260" fill="url(#pg-cadet)"/><circle cx="250" cy="70" r="30" fill="#FFE9B8" opacity=".9"/><rect y="226" width="320" height="34" fill="#2F7D4F"/><rect x="40" y="170" width="240" height="58" fill="#F4E9D8"/><rect x="132" y="120" width="56" height="108" fill="#FFF6E8"/><path d="M124 120 L160 90 L196 120Z" fill="#B5473A"/><path d="M160 90 V60" stroke="#fff" stroke-width="3"/><path d="M160 60 h26 l-6 8 l6 8 h-26z" fill="#E03131"/>${arches('#F4E9D8', '#6B4E8F', 6)}<rect x="148" y="196" width="24" height="32" rx="12" fill="#3B2A5C"/>${trees('#1F6B3E')}`,
    du: (a, b, wall) => `<defs><linearGradient id="pg-${a}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="320" height="260" fill="url(#pg-${a})"/><circle cx="60" cy="60" r="24" fill="#fff" opacity=".35"/><rect y="228" width="320" height="32" fill="#1F4D36"/><rect x="36" y="168" width="248" height="62" fill="${wall}"/><rect x="36" y="162" width="248" height="8" fill="#9C3D2E"/><path d="M118 168 V120 a42 42 0 0 1 84 0 V168Z" fill="${wall}"/><path d="M130 120 a30 30 0 0 1 60 0Z" fill="#B7472F"/><circle cx="160" cy="84" r="9" fill="#B7472F"/><path d="M160 75 v-18" stroke="#fff" stroke-width="2.5"/><g fill="#B7472F"><path d="M60 162 a16 16 0 0 1 32 0Z"/><path d="M228 162 a16 16 0 0 1 32 0Z"/></g>${arches(wall, '#7A2F22', 7)}<path d="M150 228 V190 a10 10 0 0 1 20 0 V228Z" fill="#4A1D16"/>${trees('#2E7D4F')}`,
    bup: () => `<defs><linearGradient id="pg-bup" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2B1B73"/><stop offset="1" stop-color="#7A3FF0"/></linearGradient></defs><rect width="320" height="260" fill="url(#pg-bup)"/><g fill="#fff" opacity=".8"><circle cx="50" cy="44" r="2"/><circle cx="120" cy="30" r="1.6"/><circle cx="270" cy="60" r="2"/><circle cx="220" cy="24" r="1.6"/></g><rect y="230" width="320" height="30" fill="#17102B"/><rect x="70" y="86" width="110" height="146" fill="#CFE0FF"/><rect x="180" y="126" width="80" height="106" fill="#A9C4F5"/><g stroke="#4A6FB5" stroke-width="2">${[0, 1, 2, 3, 4].map(i => `<path d="M70 ${112 + i * 24} H180"/>`).join('')}${[0, 1, 2].map(i => `<path d="M${97 + i * 27} 86 V232"/>`).join('')}${[0, 1, 2].map(i => `<path d="M180 ${150 + i * 26} H260"/>`).join('')}</g><path d="M125 86 L125 60" stroke="#fff" stroke-width="3"/><path d="M125 60 h28 l-6 8 l6 8 h-28z" fill="#FFC53D"/><circle cx="262" cy="70" r="26" fill="#FFC53D"/><path d="M262 54 l22 10 l-22 10 l-22 -10z" fill="#17102B"/><path d="M250 74 v10 q12 8 24 0 v-10" fill="none" stroke="#17102B" stroke-width="3"/>`,
    buet: () => `<defs><linearGradient id="pg-buet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E2A6B"/><stop offset="1" stop-color="#2F5BE0"/></linearGradient></defs><rect width="320" height="260" fill="url(#pg-buet)"/><g stroke="#fff" opacity=".12">${Array.from({ length: 9 }, (_, i) => `<path d="M${i * 40} 0 V260"/>`).join('')}${Array.from({ length: 7 }, (_, i) => `<path d="M0 ${i * 40} H320"/>`).join('')}</g><g transform="translate(220 90)"><circle r="46" fill="none" stroke="#9CC0FF" stroke-width="16" stroke-dasharray="14 9.2"/><circle r="34" fill="#2F5BE0" stroke="#9CC0FF" stroke-width="5"/><circle r="12" fill="#9CC0FF"/></g><g transform="translate(120 160)"><circle r="30" fill="none" stroke="#FFC53D" stroke-width="12" stroke-dasharray="10 6.8"/><circle r="22" fill="#0E2A6B" stroke="#FFC53D" stroke-width="4"/><circle r="7" fill="#FFC53D"/></g><path d="M40 200 h50 l14 -24 l18 40 l16 -22 h60" fill="none" stroke="#7CFFB2" stroke-width="3"/><circle cx="40" cy="200" r="5" fill="#7CFFB2"/><path d="M60 40 L84 110" stroke="#fff" stroke-width="4"/><path d="M60 40 L36 110" stroke="#fff" stroke-width="4"/><circle cx="60" cy="38" r="7" fill="#fff"/><path d="M42 98 a26 26 0 0 0 36 0" fill="none" stroke="#FFC53D" stroke-width="3"/>`,
  };
  const PSKY = [['#3B2A9C', '#9C7BFF', '#F2D9B8'], ['#0F6B6B', '#7FE0CF', '#F4E3C3'], ['#9C2F6B', '#FF9CC4', '#F6DDC8'], ['#B26A00', '#FFD27A', '#F8E7C6'], ['#5B3AC8', '#B794FF', '#F2E6D0'], ['#1F4FA8', '#8FB8FF', '#E9E2F7']];
  const progArt = id => `<svg class="pc-art" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${id === 'cadet' ? PSCENE.cadet() : id === 'bup' ? PSCENE.bup() : id === 'buet' ? PSCENE.buet() : PSCENE.du(...PSKY[Math.max(0, PROGRAMS.findIndex(p => p.id === id)) % PSKY.length])}</svg>`;

  const courseArt = id => progArt(id).replace('viewBox="0 0 320 260"', 'viewBox="0 40 320 170"').replace('class="pc-art"', 'class="cc-art"');

  /* ব্যানার স্লাইডের ইলাস্ট্রেশন */
  const avs = (l, x, y, sz) => cartoon(l).replace('<svg viewBox="0 0 100 100" aria-hidden="true">', `<svg x="${x}" y="${y}" width="${sz}" height="${sz}" viewBox="0 0 100 100">`);
  const slideArt = k => {
    const T1 = LOOK.t01, T2 = LOOK.t02, st = i => RLOOK[i % RLOOK.length];
    if (k === 's1') return `<svg viewBox="0 0 480 340" aria-hidden="true"><circle cx="400" cy="60" r="90" fill="#fff" opacity=".12"/><circle cx="60" cy="300" r="70" fill="#fff" opacity=".1"/>
      <rect x="50" y="40" width="340" height="220" rx="18" fill="#fff"/><rect x="64" y="54" width="312" height="192" rx="10" fill="#F1E9FF"/>
      <rect x="76" y="68" width="172" height="118" rx="8" fill="#fff" stroke="#D8C6FB" stroke-width="2"/><text x="162" y="112" font-size="22" font-weight="600" fill="#6B34E0" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">x² + y² = r²</text><path d="M104 168 L150 132 L196 168Z" fill="none" stroke="#FF8A5B" stroke-width="3"/><circle cx="222" cy="86" r="5" fill="#FFC53D"/>
      <rect x="76" y="74" width="46" height="18" rx="9" fill="#E03131"/><circle cx="88" cy="83" r="4" fill="#fff"/><text x="97" y="87" font-size="10" font-weight="600" fill="#fff" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">LIVE</text>
      ${avs(T1, 262, 66, 104)}<rect x="262" y="166" width="104" height="20" rx="10" fill="#8C52FF"/><text x="314" y="180" font-size="11" font-weight="600" fill="#fff" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">Mentor</text>
      ${[0, 1, 2, 3].map(i => `<rect x="${76 + i * 74}" y="196" width="64" height="42" rx="8" fill="#fff" stroke="#D8C6FB" stroke-width="2"/>${avs(st(i + 1), 86 + i * 74, 198, 38)}`).join('')}
      <rect x="196" y="260" width="48" height="16" fill="#E8DEFF"/><rect x="150" y="274" width="140" height="12" rx="6" fill="#fff" opacity=".9"/>
      <g transform="translate(372 34)"><rect width="84" height="54" rx="16" fill="#fff"/><path d="M18 54 L10 72 L36 54Z" fill="#fff"/><circle cx="24" cy="27" r="5" fill="#8C52FF"/><circle cx="42" cy="27" r="5" fill="#8C52FF"/><circle cx="60" cy="27" r="5" fill="#8C52FF"/></g>
      <g transform="translate(350 232)"><rect width="96" height="14" rx="4" fill="#22B8A0"/><rect x="8" y="-16" width="84" height="14" rx="4" fill="#FFC53D"/><rect x="2" y="16" width="92" height="14" rx="4" fill="#2F5BE0"/><path d="M48 -34 l30 -10 l30 10 l-30 10z" fill="#17102B"/></g>
      <path d="M430 150 l6 14 l15 2 l-11 10 l3 15 l-13 -8 l-13 8 l3 -15 l-11 -10 l15 -2z" fill="#FFC53D"/></svg>`;
    if (k === 's2') return `<svg viewBox="0 0 480 340" aria-hidden="true"><circle cx="420" cy="50" r="80" fill="#8C52FF" opacity=".25"/>
      <rect x="24" y="30" width="340" height="250" rx="22" fill="#1E1638" stroke="#4A3B7A" stroke-width="2"/>
      <rect x="40" y="46" width="176" height="146" rx="12" fill="#EFE7FF"/>${avs(T2, 78, 52, 100)}<rect x="52" y="160" width="76" height="22" rx="11" fill="#8C52FF"/><text x="90" y="175" font-size="11" font-weight="600" fill="#fff" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">Mentor</text><circle cx="196" cy="62" r="8" fill="#E03131"/>
      ${[0, 1].map(c => [0, 1, 2].map(r => `<rect x="${228 + c * 62}" y="${46 + r * 50}" width="56" height="44" rx="9" fill="#2A2050" stroke="#4A3B7A"/>${avs(st(c * 3 + r + 2), 232 + c * 62, 46 + r * 50 + 2, 40)}`).join('')).join('')}
      <rect x="40" y="200" width="76" height="46" rx="9" fill="#2A2050" stroke="#4A3B7A"/>${avs(st(7), 56, 202, 42)}
      ${[0, 1, 2].map(i => `<circle cx="${160 + i * 40}" cy="256" r="13" fill="${i === 2 ? '#E03131' : '#3B2F5C'}"/>`).join('')}<rect x="232" y="206" width="120" height="40" rx="9" fill="#2A2050"/><path d="M244 226 h20 m6 0 h20 m6 0 h20" stroke="#8C52FF" stroke-width="5" stroke-linecap="round"/>
      <rect x="290" y="8" width="96" height="36" rx="18" fill="#8C52FF"/><text x="338" y="32" font-size="19" font-weight="600" fill="#fff" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">${num('1 : 7')}</text>
      <g transform="translate(318 196)"><rect width="152" height="112" rx="18" fill="#fff"/><rect x="8" y="8" width="136" height="68" rx="10" fill="#F1E9FF"/>${avs(T1, 16, 10, 60)}${avs(st(3), 78, 10, 60)}<path d="M72 44 h10" stroke="#8C52FF" stroke-width="3" stroke-dasharray="3 3"/><rect x="40" y="84" width="72" height="22" rx="11" fill="#17102B"/><text x="76" y="100" font-size="13" font-weight="600" fill="#fff" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">${num('1 : 1')}</text></g></svg>`;
    return `<svg viewBox="0 0 480 340" aria-hidden="true"><defs><clipPath id="cl3"><rect x="60" y="30" width="330" height="250" rx="26"/></clipPath></defs><circle cx="420" cy="70" r="70" fill="#8C52FF" opacity=".15"/><circle cx="40" cy="290" r="60" fill="#8C52FF" opacity=".12"/>
      <rect x="52" y="38" width="330" height="250" rx="26" fill="#8C52FF" opacity=".25"/><g clip-path="url(#cl3)"><svg x="60" y="30" width="330" height="250" viewBox="0 0 320 260" preserveAspectRatio="xMidYMid slice">${PSCENE.cadet()}</svg></g>
      <circle cx="108" cy="236" r="62" fill="#fff"/>${avs(st(3), 52, 180, 112)}<path d="M62 190 l46 -20 l46 20 l-46 20z" fill="#17102B"/><path d="M82 200 v14 q26 14 52 0 v-14" fill="none" stroke="#17102B" stroke-width="5"/><path d="M154 190 v26" stroke="#FFC53D" stroke-width="3"/>
      <g transform="translate(372 176)"><path d="M-14 -4 L-22 40 L0 30 L22 40 L14 -4Z" fill="#E03131"/><circle r="34" fill="#FFC53D" stroke="#F2A900" stroke-width="5"/><path d="M0 -18 l6 13 l14 2 l-10 10 l3 14 l-13 -7 l-13 7 l3 -14 l-10 -10 l14 -2z" fill="#fff"/></g>
      <g transform="translate(366 20) rotate(8)"><rect width="84" height="104" rx="8" fill="#fff" stroke="#D8C6FB" stroke-width="2"/><text x="42" y="56" font-size="34" font-weight="600" fill="#E03131" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">A+</text><path d="M14 74 h56 M14 86 h40" stroke="#D8C6FB" stroke-width="4" stroke-linecap="round"/></g>
      <g transform="translate(190 292) rotate(-8)"><rect width="110" height="14" rx="3" fill="#FFC53D"/><path d="M110 0 l16 7 l-16 7z" fill="#F2D9B8"/><rect x="-10" width="10" height="14" rx="3" fill="#E03131"/></g></svg>`;
  };


  /* ---------- বান্ডেল কোর্স ---------- */
  function bundleCard(b) {
    const k = bundleCalc(b), c0 = k.cs[0];
    return `<article class="cc cc-bd" style="--cc:${progColor(c0.program)}">
      <a class="cc-top" href="#bundle-${b.id}" aria-label="${esc(L(b.title))}">${courseArt(c0.program)}<span class="cc-shade"></span>
        <span class="cc-prog">${t('bd_tag')}</span><span class="cc-feat">${t('bd_save')} ${num(b.disc)}%</span><span class="cc-emb">${subjArt(c0.subject)}</span></a>
      <div class="cc-body"><div class="tags"><span class="tag tag-bd">${num(k.cs.length)} ${t('bd_n')}</span></div>
        <h3 class="cc-title"><a href="#bundle-${b.id}">${esc(L(b.title))}</a></h3>
        <ul class="bd-l">${k.cs.slice(0, 4).map(c => `<li>${ic('check')}${esc(L(c.title))}</li>`).join('')}${k.cs.length > 4 ? `<li class="mute">+ ${num(k.cs.length - 4)} ${t('bd_more')}</li>` : ''}</ul>
        <div class="cc-price"><div><small>${t('bd_price')}</small>${prc(k.total, k.price)}</div></div>
        <a class="btn btn-p btn-block" href="#bundle-${b.id}">${t('details')}${ic('arrow')}</a></div></article>`;
  }
  /* shown wherever the catalog is empty: no sample courses, teachers or reviews exist */
  const soonSec = () => sec('sec-soft', '', `<div class="bt-form done-w"><div class="done"><span class="done-i">${ic('clock')}</span><h3>${t('soon_t')}</h3><p>${t('soon_d')}</p><div class="btns">${authUser() ? '' : `<a class="btn btn-p" href="#become-teacher">${t('nav_become')}</a> `}<a class="btn btn-o" href="/how-it-works">${t('tb3')}</a></div></div></div>`);
  function viewBundles() {
    const l = BUNDLES.filter(b => b.active && bundleCourses(b).length > 1);
    return pagehead(t('bd_t'), t('bd_d'), `<span>/</span><span>${t('bd_t')}</span>`) + sec('', '', l.length ? `<div class="grid grid-c">${l.map(bundleCard).join('')}</div>` : `<p class="mute">${t('bd_none')}</p>`);
  }
  function viewBundle(id) {
    const b = byId(BUNDLES, id); if (!b || !b.active) return view404();
    const k = bundleCalc(b); if (k.cs.length < 2) return view404();
    return `<div class="phead phead-c" style="--cc:${progColor(k.cs[0].program)}"><div class="wrap">
      <nav class="crumbs"><a href="#home">${t('nav_home')}</a><span>/</span><a href="#bundles">${t('bd_t')}</a></nav>
      <div class="tags tags-w"><span class="tag">${t('bd_tag')}</span><span class="tag">${num(k.cs.length)} ${t('bd_n')}</span><span class="tag">${t('bd_save')} ${num(b.disc)}%</span></div>
      <h1>${esc(L(b.title))}</h1><p>${esc(L(b.desc || b.title))}</p></div></div>
    <div class="wrap cd"><div class="cd-main">
      <section class="blk"><h2>${t('bd_incl')}</h2><div class="grid grid-c2">${k.cs.map(courseCard).join('')}</div></section></div>
      <aside class="cd-side"><div class="checkout"><h3>${t('bd_summary')}</h3>
        <ul class="ck-l">${k.cs.map(c => `<li><span>${esc(L(c.title))}</span><b>${money(pricingFor(c)[c.formats[0]].fullD)}</b></li>`).join('')}</ul>
        <dl class="sum"><div><dt>${t('bd_sep')}</dt><dd><s class="pr-old">${money(k.total)}</s></dd></div><div class="ok"><dt>${t('bd_disc')} (${num(b.disc)}%)</dt><dd class="pr-off">− ${money(k.save)}</dd></div><div class="tot"><dt>${t('bd_price')}</dt><dd class="pr-new">${money(k.price)}</dd></div></dl>
        ${buyBlock(k.cs) ? buyNote(buyBlock(k.cs)) : `<a class="btn btn-p btn-block btn-lg" href="#bpay-${b.id}">${t('bd_enrol')}${ic('arrow')}</a>`}<p class="co-note">${ic('video')}${t('bd_note')}</p></div></aside></div>`;
  }
  function viewBundlePay(id) {
    if (portalBounce()) return '';
    const b = byId(BUNDLES, id); if (!b || !b.active) return view404();
    const k = bdFinal(b); if (k.cs.length < 2) return view404();
    const cpn = `<div class="coupon"><label for="bcpn">${t('co_coupon')}</label><div class="cp-row"><input id="bcpn" type="text" value="${esc(BCO.id === b.id ? BCO.input : '')}" placeholder="BUNDLE10" autocomplete="off" autocapitalize="characters"><button type="button" class="btn btn-o" data-act="bapply" data-id="${b.id}">${t('apply')}</button></div>
          <small class="${k.cp ? 'okm' : BCO.id === b.id && BCO.err ? 'err' : 'hint'}" role="status">${k.cp ? '✓ ' + esc(L(k.cp)) : BCO.id === b.id && BCO.err ? t('cp_bad') : t('cp_hint')}</small></div>`;
    return pagehead(t('ck_t'), t('ck_d'), `<span>/</span><a href="#bundle-${b.id}">${esc(L(b.title))}</a><span>/</span><span>${t('ck_t')}</span>`) +
      sec('', '', `<div class="ck-wrap" id="ck-wrap">${authUser() && !buyBlock(k.cs) ? `<form class="bt-form" data-form="bcheckout" data-id="${b.id}" novalidate>
        <h3 class="fs-t">${t('ck_details')}</h3>
        <div class="row">${fld({ name: 'en_name', label: t('f_name'), req: true, auto: 'name' })}${phoneFld({ name: 'en_phone', label: t('f_phone'), req: true })}</div>
        <div class="row">${emailFld()}${fld({ name: 'en_ref', label: t('f_ref'), ph: 'CHAATRO-XXXX' })}</div>
        ${payBox()}
        <small class="err" id="e-pay" role="alert"></small>
        ${termsBox()}
        <button class="btn btn-p btn-lg btn-block" type="submit">${lang === 'bn' ? 'এখনই পেমেন্ট করুন' : 'Pay Now'}${ic('arrow')}</button>
        <div id="pay-note" aria-live="polite">${bpayNote()}</div>
      </form>` : ''}${authUser() && buyBlock(k.cs) ? blockGate(buyBlock(k.cs)) : !authUser() ? buyGate() : ''}
        <aside class="checkout"><h3>${t('ck_summary')}</h3><div class="ck-c" style="--cc:${progColor(k.cs[0].program)}"><span><b>${esc(L(b.title))}</b><small>${t('bd_tag')} · ${num(k.cs.length)} ${t('bd_n')}</small></span></div>
          <ul class="ck-l ck-courses">${k.cs.map(c => `<li><i class="ck-mini" style="--cc:${progColor(c.program)}">${c.thumb ? ckImg(c) : subjArt(c.subject)}</i><span>${esc(L(c.title))}</span><b>${money(pricingFor(c)[c.formats[0]].fullD)}</b></li>`).join('')}</ul>
          <dl class="sum"><div><dt>${t('bd_sep')}</dt><dd><s class="pr-old">${money(k.total)}</s></dd></div><div class="ok"><dt>${t('bd_disc')}</dt><dd class="pr-off">− ${money(k.save)}</dd></div>${k.cut ? `<div class="ok"><dt>${t('sum_cp')}</dt><dd class="pr-off">− ${money(k.cut)}</dd></div>` : ''}<div class="tot"><dt>${t('sum_total')}</dt><dd class="pr-new">${money(k.final)}</dd></div></dl>${cpn}
          <a class="btn btn-o btn-block" href="#bundle-${b.id}">${t('ck_change')}</a></aside></div>`);
  }

  /* ---------- the home page animation, just before the course section ---------- */
  /* the home page animation (js/homeanim.js moves it): the words are here so that they follow the language button */
  /* The animation section is switched off (owner's request, 30 Dec 2026). Set this to true to show it again. */
  const HOME_ANIM = !!window.CHAATRO_HOME_ANIM;   /* the tests switch it on to keep it working */
  const hwStrip = () => `<section class="sec ha-sec"><div class="wrap">
    <div class="ha" lang="bn" data-child="${esc(t('ha_child'))}" data-parent="${esc(t('ha_parent'))}" data-mentor="${esc(t('ha_mentor'))}">
      <div class="ha-caps">${[1, 2, 3, 4, 5].map(i => `<p class="ha-cap${i === 1 ? ' on' : ''}">${esc(t('ha_' + i))}</p>`).join('')}</div>
      <svg viewBox="0 0 360 270" role="img" aria-label="${esc([1, 2, 3, 4, 5].map(i => t('ha_' + i)).join(' '))}"></svg>
      <button type="button" class="btn btn-p" data-act="hafind">${esc(t('ha_cta'))}${ic('arrow')}</button>
    </div></div></section>`;

  function viewHome() {
    const feat = liveCourses().filter(c => c.featured);
    const ftch = pubTeachers().filter(x => ['t01', 't02', 't08'].includes(x.id));
    const LC = liveCourses(), none = !LC.length;
    const avg = LC.length ? (LC.reduce((s, c) => s + c.rating, 0) / LC.length).toFixed(1) : '0';
    const stu = LC.reduce((s, c) => s + c.enrolled, 0);
    return `
    <section class="banner"><div class="wrap">
      <div class="slides" role="region" aria-roledescription="carousel" aria-label="${t('banner_label')}">
        ${(SLIDES_ALL.filter(s => !(SITE.data.slides[s.k] || {}).off).length ? SLIDES_ALL.filter(s => !(SITE.data.slides[s.k] || {}).off) : SLIDES_ALL).map((s, i) => `<div class="slide ${s.cls}" data-i="${i}" aria-hidden="${i !== 0}" ${i === 0 ? 'data-on="1"' : ''}>
          <div class="sl-txt"><span class="sl-eyebrow">${t(s.k + '_e')}</span><h1>${t(s.k + '_t')}</h1><p>${t(s.k + '_d')}</p>
          <div class="sl-cta">${s.go ? `<a class="btn btn-w" href="${s.go}">${t(s.k + '_c')}${ic('arrow')}</a>`
            : `<button class="btn btn-w" data-go-filter="${s.pick || ''}" data-prog="${s.prog || ''}">${t(s.k + '_c')}${ic('arrow')}</button>`}</div></div>
          <div class="sl-art" aria-hidden="true">${(SITE.data.slides[s.k] || {}).img ? `<img class="sl-img" src="${SITE.data.slides[s.k].img}" alt="">` : s.pic ? `<img class="sl-img" src="${s.pic}" alt="" loading="lazy">` : slideArt(s.k)}</div></div>`).join('')}
        <div class="sl-ctl"><button data-act="prev" aria-label="${t('prev')}">${ic('left')}</button>
          <div class="dots">${Array.from({ length: SLIDES.length }, (_, i) => i).map(i => `<button data-act="dot" data-i="${i}" aria-label="${num(i + 1)}" aria-current="${i === 0}"></button>`).join('')}</div>
          <button data-act="next" aria-label="${t('next')}">${ic('right')}</button></div>
      </div>
    </div></section>

    <section class="ncb-sec"><div class="wrap"><div class="ncb">
      <div class="ncb-t"><h2 lang="en">${ncLogo()}</h2><p>${t('nc_d')}</p>
        <div class="ncb-b"><a class="btn" href="/courses/cadet">${t('nc_b1')}</a><a class="btn" href="/mentors/cadet">${t('nc_b2')}</a></div></div>
      <figure><img src="img/next-cadet.webp" alt="" width="1152" height="864" decoding="async"></figure>
    </div></div></section>

    ${none ? soonSec() : ''}

    ${none ? '' : sec('sec-soft', sechead(t('prog_t'), t('prog_d')), scroller(progOrder().map(p => {
      const n = liveCourses().filter(c => c.program === p.id).length;
      return `<button class="scr-i pcard" data-pick="program" data-val="${p.id}" data-go="1">${p.thumb ? `<img class="pc-thumb" src="${p.thumb}" alt="" loading="lazy" decoding="async">` : progArt(p.id)}<span class="pc-shade"></span><span class="pc-code">${esc(p.code)}</span><span class="pc-t">${esc(L(p))}</span><span class="pc-d">${esc(L(p.d))}</span><span class="pc-n">${num(n)} ${t('courses_n')}${ic('arrow')}</span></button>`;
    }).join(''), 'programs'))}

    ${none || !HOME_ANIM ? '' : hwStrip()}

    ${!pubTeachers().length ? '' : sec('sec-soft', sechead(t('brt_t'), t('brt_d'), `<a class="btn btn-o" href="#teachers">${t('all_teachers')}${ic('arrow')}</a>`), scroller(teachersRanked().map(x => `<div class="scr-i scr-t1">${teacherCard(x)}</div>`).join(''), 'teachers'))}

    ${none ? '' : sec('sec-filter', '', `${filterBar(true)}<div class="grid grid-c" id="results"></div>
      <div class="more" id="rmore" hidden><a class="btn btn-o" href="#courses">${t('see_all_courses')}${ic('arrow')}</a></div>`)}



    ${window.CHWEB ? CHWEB.homeSection() : ''}   ${''/* mentors sit above the course list, the webinars right below it (owner, 30 Dec 2026) */}

    ${!REVIEWS.some(r => r.rating === 5) ? '' : sec('', sechead(t('rev_t'), t('rev_d')), scroller(REVIEWS.filter(r => r.rating === 5).slice(0, 10).map(r => `<div class="scr-i scr-r">${reviewCard(r)}</div>`).join(''), 'reviews'))}


    ${BUNDLES.some(b => b.active && bundleCourses(b).length > 1) ? sec('sec-soft', sechead(t('bd_t'), t('bd_d'), `<a class="btn btn-o" href="#bundles">${t('bd_all')}${ic('arrow')}</a>`), `<div class="grid grid-c">${BUNDLES.filter(b => b.active && bundleCourses(b).length > 1).map(bundleCard).join('')}</div>`) : ''}

    ${sec('sec-dark', sechead(t('fmt_t'), t('fmt_d')), `<div class="fmt">
      <div class="fmt-c"><span class="fmt-n">${num('1 : 1')}</span><h3>${t('one_fmt')}</h3><p>${t('fmt_one_d')}</p><ul><li>${ic('check')}${t('fmt_one_1')}</li><li>${ic('check')}${t('fmt_one_2')}</li><li>${ic('check')}${t('fmt_one_3')}</li></ul></div>
      <div class="fmt-c fmt-hi"><span class="fmt-n">${num('1 : 7')}</span><h3>${t('group_fmt')}</h3><p>${t('fmt_grp_d')}</p><ul><li>${ic('check')}${t('fmt_grp_1')}</li><li>${ic('check')}${t('fmt_grp_2')}</li><li>${ic('check')}${t('fmt_grp_3')}</li></ul></div>
    </div>`)}

    ${none ? '' : sec('', sechead(t('stats_t')), `<div class="stats">
      <div><b>${num(LC.length)}</b><span>${t('st_courses')}</span></div>
      <div><b>${num(pubTeachers().length)}</b><span>${t('st_teachers')}</span></div>
      <div><b>${num(stu)}+</b><span>${t('st_students')}</span></div>
      <div><b>${num(avg)}</b><span>${t('st_rating')}</span></div></div>`)}


    ${BLOG.length ? sec('', sechead(t('blog_t'), t('blog_home_d'), `<a class="btn btn-o" href="#blog">${t('all_posts')}${ic('arrow')}</a>`), `<div class="grid grid-b">${BLOG.slice(0, 3).map(blogCard).join('')}</div>`) : ''}

    ${sec('', '', `<div class="cta"><div><h2>${t('cta_t')}</h2><p>${t('cta_d')}</p></div><div class="cta-b">${authUser() ? `<a class="btn btn-w" href="#courses">${t('nav_courses')}</a><a class="btn btn-ow" href="${homeHash()}">${lang === 'bn' ? 'ড্যাশবোর্ড' : 'Dashboard'}</a>` : `<a class="btn btn-w" href="#signup">${t('signup')}</a>`}</div></div>`)}
    ${authUser() ? '' : sec('', '', `<div class="mban"><span class="mban-o mban-o1"></span><span class="mban-o mban-o2"></span>
      <div class="mban-t"><span class="mban-e">${ic('award')}${t('mb_e')}</span><h2>${t('mb_t1')} <span class="mban-rot"><span>${t('mb_w1')}</span><span>${t('mb_w2')}</span></span><br>${t('mb_t2')}</h2><p>${t('mb_d')}</p>
        <ul class="mban-p"><li>${ic('users')}${t('mb_p1')}</li><li>${ic('calendar')}${t('mb_p2')}</li><li>${ic('shield')}${t('mb_p3')}</li></ul></div>
      <div class="mban-b"><a class="btn btn-w btn-lg" href="#become-teacher">${t('nav_become')}${ic('arrow')}</a><small>${t('mb_n')}</small></div>
      <div class="mban-ph" aria-hidden="true"><img src="img/mentor-banner.webp" alt="" width="660" height="591" loading="lazy" decoding="async"></div></div>`)}`;
  }

  function reviewCard(r) {
    const c = byId(COURSES, r.course);
    return `<figure class="rv"><div class="rv-s">${Array.from({ length: 5 }, (_, i) => `<span class="${i < r.rating ? 'on' : ''}">${star}</span>`).join('')}</div>
      <blockquote>${esc(L(r.text))}</blockquote>
      <figcaption class="rv-by"><span class="av av-img" style="--s:46px" aria-hidden="true">${r.photo ? `<img src="${r.photo}" alt="" referrerpolicy="no-referrer" style="width:100%;height:100%;object-fit:cover;border-radius:50%">` : cartoon(RLOOK[Math.max(0, REVIEWS.indexOf(r)) % RLOOK.length])}</span><div><b>${esc(L(r.name))}</b><small>${esc(L(r.from))}</small>${c ? `<a href="${chCoursePath(c)}">${esc(L(c.title))}</a>` : (r.teacher && byId(TEACHERS, r.teacher) ? `<a href="/mentor/${r.teacher}">${esc(L(byId(TEACHERS, r.teacher).n))}</a>` : '')}</div></figcaption></figure>`;
  }

  /* the "Next Cadet by Ex-Cadets" lockup (both lines the same length, white on violet and pink) and the thin program banner of the two cadet pages */
  const ncLogo = () => `<svg class="ncl" viewBox="0 0 320 130" role="img" aria-label="Next Cadet by Ex-Cadets"><defs><linearGradient id="nc-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b21d6"/><stop offset=".5" stop-color="#8c52ff"/><stop offset="1" stop-color="#f0479b"/></linearGradient><clipPath id="nc-c"><rect width="320" height="130" rx="20"/></clipPath></defs><g clip-path="url(#nc-c)"><rect width="320" height="130" fill="url(#nc-g)"/><circle cx="292" cy="10" r="58" fill="#fff" opacity=".12"/><circle cx="20" cy="132" r="48" fill="#fff" opacity=".10"/></g><polygon points="32.0,17.0 34.2,22.9 40.6,23.2 35.6,27.2 37.3,33.3 32.0,29.8 26.7,33.3 28.4,27.2 23.4,23.2 29.8,22.9" fill="#FFD44D"/><polygon points="288.0,99.0 290.2,104.9 296.6,105.2 291.6,109.2 293.3,115.3 288.0,111.8 282.7,115.3 284.4,109.2 279.4,105.2 285.8,104.9" fill="#FFD44D"/><text class="ncl-a" x="32" y="73" font-size="50" textLength="256" lengthAdjust="spacingAndGlyphs" style="filter:drop-shadow(0 3px 0 rgba(0,0,0,.28))">NEXT CADET</text><rect x="28" y="84" width="264" height="31" rx="15.5" fill="#fff" opacity=".18"/><text class="ncl-b" x="48" y="106" font-size="19" textLength="224" lengthAdjust="spacing">by EX-CADETS</text></svg>`;
  const ncStrip = () => `<div class="wrap"><div class="ncs">${ncLogo()}<p>${t('nc_s')}</p></div></div>`;
  const cadetCourses = () => { const r = route(); return r.name === 'courses' && r.prog === 'cadet'; };
  function viewCourses() {
    /* /courses/cadet: its own heading, always the cadet program, no program buttons */
    if (cadetCourses()) { F.program = 'cadet'; const h = t('nc_ct'); return ncStrip() + pagehead(h, t('nc_cd'), `<span>/</span><span>${h}</span>`) +
      (!liveCourses().length ? soonSec() : sec('sec-filter', '', `${filterBar().replace(/<div class="chips"[\s\S]*?<\/div>/, '')}<div class="grid grid-c" id="results"></div>`)); }
    return pagehead(t('nav_courses'), t('courses_d'), `<span>/</span><span>${t('nav_courses')}</span>`) +
      (!liveCourses().length ? soonSec() : sec('sec-filter', '', `${filterBar()}<div class="grid grid-c" id="results"></div>`));
  }

  /* ---------- course detail ---------- */
  let CO = null;
  /* the signed-in student's referral wallet balance (taka), loaded once per checkout visit; null = not loaded yet */
  const WALLET = { bal: null, loading: false };
  async function loadWallet() {
    if (WALLET.loading) return; WALLET.loading = true;
    try {
      const tk = window.CHAUTH ? await CHAUTH.token() : null;
      if (!tk) { WALLET.bal = 0; return; }
      const r = await fetch('/api/me?inbox=wallet', { headers: { Authorization: 'Bearer ' + tk } });
      const d = await r.json().catch(() => ({}));
      WALLET.bal = d && d.ok ? Math.round(+d.wallet || 0) : 0;
    } catch (e) { WALLET.bal = 0; }
    finally { WALLET.loading = false; if (/^#checkout-/.test(location.hash)) CH.rerender(); }
  }
  function planOptions(c, fmt) {
    if (c.free) return [{ key: 'full', m: 0, actual: 0, disc: 0 }];
    if (c.plans && c.plans[fmt]) return c.plans[fmt];
    const p = pricingFor(c)[fmt];
    return [{ key: 'full', m: 0, actual: p.fullA, disc: p.fullD }, { key: 'month', m: 1, actual: p.perA, disc: p.perD }];
  }
  /* দাম: মূল দাম লাল কাটা, আসল (ছাড়ের পর) দাম সি-গ্রিন, সঙ্গে ছাড়ের অঙ্ক */
  const prc = (a, d) => `<span class="pr"><b class="pr-new">${money(d)}</b>${a > d ? ` <s class="pr-old">${money(a)}</s> <em class="pr-off">− ${money(a - d)}</em>` : ''}</span>`;
  /* the course card shows the smallest payment a student can start with: "Starting from ৳X / month" */
  const freeTag = () => `<span class="pr pr-from"><b class="pr-new">${t('free_c')}</b></span>`;
  const fromPrice = (c, f) => {
    if (c.free) return freeTag();
    const os = (planOptions(c, f) || []).filter(o => o && +o.disc > 0); if (!os.length) return '';
    const o = os.reduce((a, b) => (+b.disc < +a.disc ? b : a));
    const per = o.m === 0 ? (lang === 'bn' ? 'পুরো কোর্স' : 'full course') : o.m === 1 ? (lang === 'bn' ? '/ মাস' : '/ month') : (lang === 'bn' ? '/ ' + num(o.m) + ' মাস' : '/ ' + o.m + ' months');
    return `<span class="pr pr-from"><small class="pr-lbl">${lang === 'bn' ? 'শুরু' : 'Starting from'}</small> <b class="pr-new">${money(o.disc)}</b> <small class="pr-per">${per}</small>${+o.actual > +o.disc ? ` <s class="pr-old">${money(o.actual)}</s>` : ''}</span>`;
  };
  const BCO = { id: '', code: '', input: '', err: false };
  /* a coupon is only ever known through the server's answer (CHCAT.checkCoupon), remembered per code + course */
  const couponRec = (code, o) => (window.CHCAT && CHCAT.coupon ? CHCAT.coupon(code, o) : null);
  const bcouponFor = (b, code) => couponRec(code, { bid: b.id });
  const bdFinal = b => { const k = bundleCalc(b), cp = BCO.id === b.id ? bcouponFor(b, BCO.code) : null, cut = cp ? (cp.type === 'pct' ? Math.round(k.price * cp.v / 100) : Math.min(cp.v, k.price)) : 0; return Object.assign({}, k, { cp, cut, final: k.price - cut }); };
  const cyc = (c, o) => (o.m === 0 ? 1 : Math.max(1, Math.ceil(c.months / o.m)));
  const planLabel = o => (o.m === 0 ? t('plan_full') : (lang === 'bn' ? 'প্রতি ' + num(o.m) + ' মাস পর পর' : 'Every ' + o.m + (o.m === 1 ? ' month' : ' months')));
  const firstOf = o => (o.m === 0 ? o.disc : (o.first != null ? o.first : o.disc));
  function planSub(c, o) {
    if (o.m === 0) return `<s>${money(o.actual)}</s>`;
    const cy = cyc(c, o);
    if (o.first != null && cy > 1) return (lang === 'bn' ? `প্রথমবার ${money(o.first)}, পরে ${money(o.disc)}` : `First ${money(o.first)}, then ${money(o.disc)}`) + ` · ${num(cy)}×`;
    return `<s>${money(o.actual)}</s> · ${num(cy)}×`;
  }
  const couponFor = (c, code) => couponRec(code, { cid: c.id });
  function calc(c, st) {
    const opts = planOptions(c, st.fmt), o = opts.find(x => x.key === st.plan) || opts[0];
    const tt = planTotal(c, o), cp = couponFor(c, st.code);
    const cut = cp ? (cp.type === 'pct' ? Math.round(tt.d * cp.v / 100) : Math.min(cp.v, tt.d)) : 0;
    const f = firstOf(o);
    return { opt: o, cy: cyc(c, o), actual: tt.a, disc: tt.d, cut, total: tt.d - cut, one: o.m === 0, now: Math.max(0, f - Math.round(cut * f / Math.max(1, tt.d))) };
  }
  /* referral discount PREVIEW on the amount charged now (CO.refCfg = {type,v} set after the server validates the code).
     The server (api/eps/init.js) applies the real, authoritative discount; this is only for display. */
  const refCut = base => { const r = CO && CO.refCfg; if (!r || !(r.v > 0) || !(base > 0)) return 0; const a = r.type === 'pct' ? Math.round(base * r.v / 100) : Math.min(r.v, base); return Math.max(0, Math.min(base, a)); };

  function checkoutCard(c) {
    const st = CO, pr = pricingFor(c), k = calc(c, st);
    if (c.free) {
      const no = buyBlock(byId(COURSES, secPick(c)) || c);
      return `<div class="co-h"><h3>${t('co_title')}</h3></div>
      <div class="co-fmt">${fmtTag(c)}<small>${fmtDesc(st.fmt)}</small></div>
      ${st.fmt === 'one' ? `<div class="coupon"><label for="pref">${t('pref_time')}</label><input id="pref" data-co="pref" type="text" value="${esc(st.pref || '')}" placeholder="${t('pref_ph')}" autocomplete="off"><small class="hint">${t('pref_hint')}</small></div>` : `<p class="co-note">${ic('users')}${grpNote(st.fmt)}</p>`}
      <dl class="sum"><div class="tot"><dt>${t('sum_total')}</dt><dd class="pr-new">${t('free_c')}</dd></div></dl>
      ${no ? buyNote(no) : `<button class="btn btn-p btn-block btn-lg" data-act="enroll">${t('enroll_free')}${ic('arrow')}</button>`}`;
    }
    const fmtOpt = f => `<label class="opt ${st.fmt === f ? 'on' : ''}"><input type="radio" name="fmt" value="${f}" data-co="fmt" ${st.fmt === f ? 'checked' : ''}>
      <span><b>${esc(ctName(f))}</b><small>${fmtDesc(f)}</small></span>
      <em>${money(pr[f].fullD)}</em></label>`;
    const planOpt = o => `<label class="opt ${k.opt.key === o.key ? 'on' : ''}"><input type="radio" name="plan" value="${o.key}" data-co="plan" ${k.opt.key === o.key ? 'checked' : ''}>
      <span><b>${planLabel(o)}</b><small>${planSub(c, o)}</small></span><em>${money(firstOf(o))}${o.m ? '<i> ' + t('sum_first') + '</i>' : ''}</em></label>`;
    const cp = couponFor(c, st.code);
    return `<div class="co-h"><h3>${t('co_title')}</h3></div>
      <div class="co-fmt">${fmtTag(c)}<small>${fmtDesc(st.fmt)} · ${money(pr[st.fmt].fullD)}</small></div>
      ${st.fmt === 'one' ? `<div class="coupon"><label for="pref">${t('pref_time')}</label><input id="pref" data-co="pref" type="text" value="${esc(st.pref || '')}" placeholder="${t('pref_ph')}" autocomplete="off"><small class="hint">${t('pref_hint')}</small></div>` : `<p class="co-note">${ic('users')}${grpNote(st.fmt)}</p>`}
      <fieldset class="co-g"><legend>${t('co_plan')}</legend>${planOptions(c, st.fmt).map(planOpt).join('')}</fieldset>
      <div class="coupon"><label for="cpn">${t('co_coupon')}</label>
        <div class="cp-row"><input id="cpn" type="text" value="${esc(st.input || '')}" placeholder="" autocomplete="off" autocapitalize="characters"><button class="btn btn-o" data-act="apply">${t('apply')}</button></div>
        <small class="${cp ? 'okm' : st.err ? 'err' : 'hint'}" role="status">${cp ? '✓ ' + esc(L(cp)) : st.err ? t('cp_bad') : t('cp_hint')}</small></div>
      <dl class="sum">
        ${k.actual > k.disc ? `<div><dt>${lang === 'bn' ? 'আসল দাম' : 'Actual price'}</dt><dd><s class="pr-old">${money(k.actual)}</s></dd></div><div class="ok"><dt>${lang === 'bn' ? 'ছাড়' : 'Discount'}</dt><dd class="pr-off">− ${money(k.actual - k.disc)}</dd></div>` : ''}
        <div><dt>${t('sum_price')}</dt><dd class="pr-new">${money(k.disc)}</dd></div>
        ${k.cut ? `<div class="ok"><dt>${t('sum_cp')}</dt><dd>− ${money(k.cut)}</dd></div>` : ''}
        <div class="tot"><dt>${t('sum_total')}</dt><dd>${money(k.total)}</dd></div>
        <div class="now"><dt>${k.one ? t('sum_now') : t('sum_first')}</dt><dd>${money(k.now)}</dd></div>
      </dl>
      ${buyBlock(byId(COURSES, secPick(c)) || c) ? buyNote(buyBlock(byId(COURSES, secPick(c)) || c)) : `<button class="btn btn-p btn-block btn-lg" data-act="enroll">${t(st.fmt === 'one' ? 'enroll_one' : 'enroll_grp')}${ic('arrow')}</button>`}`;
  }

  /* মেন্টরের যোগ করা মডিউল ও লেসন প্ল্যান — কোর্স পেজে কেনার আগে দেখায় */
  function curriculumHtml(cid) {
    const cu = window.PX && PX.currOf && PX.currOf(cid); if (!cu) return '';
    const bn = lang === 'bn', cnt = PX.currCount(cid), TY = { live: ['video', bn ? 'লাইভ ক্লাস' : 'Live class'], video: ['play', bn ? 'ভিডিও' : 'Video'], notes: ['file', bn ? 'নোট / পিডিএফ' : 'Notes / PDF'], quiz: ['award', bn ? 'কুইজ / মডেল টেস্ট' : 'Quiz / model test'], assign: ['book', bn ? 'অ্যাসাইনমেন্ট' : 'Assignment'] };
    return `<p class="mute sm">${num(cnt[0])} ${bn ? 'মডিউল' : 'modules'} · ${num(cnt[1])} ${bn ? 'লেসন' : 'lessons'}</p><div class="acc">${cu.modules.map((m, i) => `<details ${i === 0 ? 'open' : ''}><summary><span class="an">${num(i + 1)}</span>${esc(m.title)}<small class="lsn-n">${num(m.lessons.length)} ${bn ? 'লেসন' : 'lessons'}</small></summary>${m.desc ? `<p>${esc(m.desc)}</p>` : ''}<ol class="lsn">${m.lessons.map(l => { const ty = TY[l.type] || TY.live; return `<li><span class="lsn-i">${ic(ty[0])}</span><div><b>${esc(l.title)}</b><em>${ty[1]}${l.when ? ' · ' + esc(l.when) : ''}${l.dur ? ' · ' + num(l.dur) + (bn ? ' মিনিট' : ' min') : ''}</em>${l.plan ? `<p>${esc(l.plan)}</p>` : ''}${l.file ? `<small class="mute">${ic('file')} ${esc(l.file)} ${bn ? '(এনরোলমেন্টের পর ডাউনলোড)' : '(download after enrollment)'}</small>` : ''}</div></li>`; }).join('') || `<li class="mute">${bn ? 'লেসন শিগগিরই যোগ হবে' : 'Lessons coming soon'}</li>`}</ol></details>`).join('')}</div>`;
  }

  let CDT = { id: '', tab: 'sched' };   /* the open tab of the course page (the class schedule by default) */
  function viewCourse(id) {
    if (CDT.id !== id) CDT = { id, tab: 'sched' };
    const cdTab = CDT.tab;
    if (/^pv-/.test(String(id)) && !pvCourse(id)) { location.replace('#a-courses'); return ''; }   /* a preview does not survive a reload: back to the admin list */
    const c = byId(COURSES, id); if (!c || c.off || !progOn(c.program)) return view404();
    const tc = teacherOf(c), prog = progOf(c), sub = byId(SUBJECTS, c.subject);
    if (!CO || CO.id !== c.id) CO = { id: c.id, fmt: c.formats[0], plan: 'x', code: '', input: '', err: false, ref: '', refInput: storedRef(), refCfg: null, refErr: false, wallet: 0 };
    const secs = c.secs || [];
    if (secs.length > 1) { if (!secs.some(x => x.id === CO.sec)) CO.sec = (secs.find(x => !x.full) || secs[0]).id; } else CO.sec = c.id;
    const ss = secs.find(x => x.id === CO.sec) || { start: c.start, days: c.days, slots: c.slots, time: c.time, left: c.seats, cap: ctSeats(c.formats[0]) };
    const topics = TOPICS[c.kind === 'crash' ? 'crash' : c.subject] || TOPICS.combined;
    const revIds = new Set([c.id].concat(secs.map(x => x.id))), revs = REVIEWS.filter(r => revIds.has(r.course));
    const k = calc(c, CO);
    try { if (window.MP) MP.once('vc:' + c.id, 'ViewContent', { content_name: (c.title && c.title.en) || L(c.title), content_ids: [c.id], content_type: 'product', value: k.total, currency: 'BDT' }); } catch (e) { /* ignore */ }
    const sameT = liveCourses().filter(x => x.id !== c.id && (x.program === c.program || x.teacher === c.teacher)).slice(0, 3);
    const outcomes = c.kind === 'crash' ? ['out_c1', 'out_c2', 'out_c3', 'out_c4'] : ['out_r1', 'out_r2', 'out_r3', 'out_r4'];
    const myNotices = (window.CHCAT && CHCAT.notices ? CHCAT.notices() : []).filter(no => no && no.cid === c.id);
    /* the admin's bar on a preview: what this is, and the decision buttons (handled in js/portal-admin.js) */
    const pvBar = c.preview ? `<div class="pv-bar" style="position:sticky;top:0;z-index:60;background:#15101f;color:#fff;padding:.6rem 1rem"><div class="wrap" style="display:flex;gap:.75rem;align-items:center;flex-wrap:wrap;justify-content:space-between">
      <span><b>${lang === 'bn' ? 'অ্যাডমিন প্রিভিউ' : 'Admin preview'}</b> · ${lang === 'bn' ? 'কোর্সটি এখনো লাইভ নয়। অনুমোদন দিলে ওয়েবসাইটে ঠিক এভাবেই দেখাবে।' : 'This course is not live yet. This is how it will look on the website once approved.'}</span>
      <span style="display:flex;gap:.5rem;flex-wrap:wrap"><button class="btn btn-w btn-sm" type="button" data-pa="pvback">← ${lang === 'bn' ? 'অ্যাডমিন প্যানেল' : 'Back to admin'}</button><button class="btn btn-p btn-sm" type="button" data-pa="pvok" data-id="${esc(c.reqId || '')}">${lang === 'bn' ? 'অনুমোদন ও লাইভ' : 'Approve & go live'}</button><button class="btn btn-o btn-sm danger" style="background:#fff" type="button" data-pa="pvno" data-id="${esc(c.reqId || '')}">${lang === 'bn' ? 'বাতিল' : 'Reject'}</button></span></div></div>` : '';
    return `${pvBar}
    <div class="phead phead-c" style="--cc:${progColor(c.program)}"><div class="wrap">
      <nav class="crumbs"><a href="#home">${t('nav_home')}</a><span>/</span><a href="#courses">${t('nav_courses')}</a><span>/</span><span>${esc(L(prog.s))}</span></nav>
      <div class="tags tags-w">${fmtTag(c)}${kindTag(c)}${mediumTag(c)}<span class="tag">${esc(progName(c))}</span><span class="tag">${esc(subName(c))}</span><span class="tag">ID ${c.pid}</span></div>
      <h1>${esc(L(c.title))}</h1><p class="phead-sub">${esc(plain(L(c.short)).slice(0, 150))}${plain(L(c.short)).length > 150 ? '…' : ''}</p>
      <ul class="meta meta-w"><li>${ic('calendar')}${t('starts')}: ${fdate(c.start)}</li><li>${ic('clock')}${num(c.weeks)} ${t('weeks')} · ${num(c.cpw)} ${t('cls_week')}</li><li>${ic('users')}${num(c.enrolled)} ${t('enrolled')}</li><li>${rateN(c.rating, c.reviews)}</li></ul>
      <div class="cd-hero">
        <div class="cd-hero-v">${(c.video && ytId(c.video)) || c.thumb ? player(c.video, c.thumb, L(c.title)) : `<div class="video"><span class="vplay">${ic('play')}</span><div><b>${t('intro_video')}</b><small>${t('video_note')}</small></div></div>`}</div>
        <div class="cd-hero-t"><a class="thl" href="${chMentorPath(tc)}">${avatar(tc, 64)}<span><b>${esc(L(tc.n))}${flagMark(tc)}</b><small>${esc(instOf(tc))}${L(tc.dept) ? ' · ' + esc(L(tc.dept)) : ''}</small><span class="meta"><span>${rateN(tc.rating, tc.reviews)}</span><span>${ic('users')}${num(tc.stu)} ${t('students')}</span><span>${ic('clock')}${num(tc.exp)} ${t('yrs_exp')}</span></span></span></a>
          <p>${esc(L(tc.bio))}</p><div class="vbadges">${verBadges(tc)}</div>${window.PXB ? PXB.strip(tc) : ''}
          <a class="btn btn-o btn-sm" href="${chMentorPath(tc)}">${t('view_profile')}${ic('arrow')}</a></div>
      </div>
    </div></div>
    <div class="wrap cd">
      <div class="cd-main">
        ${myNotices.length ? `<section class="blk cd-notices"><h2>${lang === 'bn' ? 'কোর্স নোটিশ' : 'Course notices'}</h2><div class="notices">${myNotices.map(no => `<div class="notice-item"><div class="notice-h"><b>${esc(no.title)}</b><small>${fdate(no.date)}</small></div><p>${esc(no.body)}</p></div>`).join('')}</div></section>` : ''}
        <div class="cd-tw">
        <nav class="cd-tabs sticky-tabs" role="tablist" aria-label="${lang === 'bn' ? 'কোর্সের তথ্য' : 'Course information'}">${[['sched', lang === 'bn' ? 'ক্লাস শিডিউল' : 'Class schedule'], ['content', t('content')], ['details', lang === 'bn' ? 'কোর্স ডিটেইলস' : 'Course details'], ['reviews', t('reviews')], ['policy', t('policies')]].map(([k, l]) => `<button type="button" role="tab" class="cd-tab${cdTab === k ? ' on' : ''}" data-act="cdtab" data-tab="${k}" aria-selected="${cdTab === k}">${l}</button>`).join('')}</nav>
        <section class="blk" data-cdp="details"><h2>${t('about_course')}</h2>
          <div class="rich">${rich(L(c.short))}</div><p>${t(c.kind === 'crash' ? 'crash_about' : 'reg_about')}</p>
          <ul class="outs">${outcomes.map(o => `<li>${ic('check')}${t(o)}</li>`).join('')}</ul></section>

        <section class="blk" data-cdp="content"><h2>${t('content')}</h2>${(c.topics && c.topics.length)
          ? `<div class="acc">${c.topics.map((x, i) => `<details ${i === 0 ? 'open' : ''}><summary><span class="an">${num(i + 1)}</span>${esc(x.t)}${x.subs && x.subs.length ? `<small class="lsn-n">${num(x.subs.length)} ${lang === 'bn' ? 'সাব-টপিক' : 'sub-topics'}</small>` : ''}</summary>${x.subs && x.subs.length ? `<ul class="subs">${x.subs.map(s => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}</details>`).join('')}</div>`
          : (curriculumHtml(c.id) || `<div class="acc">${topics.map((x, i) => `<details ${i === 0 ? 'open' : ''}><summary><span class="an">${num(i + 1)}</span>${esc(L(x.t))}</summary><p>${esc(L(x.p))}</p></details>`).join('')}</div>`)}</section>

        <section class="blk" data-cdp="sched"><h2>${t('batch_sched')}</h2>
          ${secs.length > 1 ? `<div class="bsecs" role="radiogroup" aria-label="${lang === 'bn' ? 'সেকশন' : 'Sections'}">${secs.map(x => `<button type="button" class="bsec${x.id === CO.sec ? ' on' : ''}${x.full ? ' full' : ''}" role="radio" aria-checked="${x.id === CO.sec}" data-act="pick-sec" data-id="${esc(x.id)}"><b>${lang === 'bn' ? 'সেকশন' : 'Section'} ${num(x.no)}</b><span>${esc(schedule(x))}</span><small>${t('starts')}: ${fdate(x.start)}</small><em>${x.full ? (lang === 'bn' ? 'ভর্তি শেষ' : 'Full') : (c.formats.includes('one') ? (lang === 'bn' ? 'খালি আছে' : 'Open') : num(x.left) + ' ' + (lang === 'bn' ? 'সিট বাকি' : 'seats left'))}</em></button>`).join('')}</div>` : ''}
          <div class="info">
            <div>${ic('calendar')}<span><small>${t('starts')}</small><b>${fdate(ss.start)}</b></span></div>
            <div>${ic('clock')}<span><small>${t('class_days')}</small><b>${esc(schedule(ss))}</b></span></div>
            ${c.kind === 'crash' ? `<div>${ic('award')}<span><small>${t('model_tests')}</small><b>${t('mt_val')}</b></span></div>` : `<div>${ic('book')}<span><small>${t('duration')}</small><b>${num(c.weeks)} ${t('weeks')}</b></span></div>`}
            ${!c.formats.includes('one') ? `<div>${ic('users')}<span><small>${t('seats_left')}</small><b>${num(ss.left)} / ${num(ctSeats(c.formats[0]))}</b></span></div>` : `<div>${ic('users')}<span><small>${t('co_fmt')}</small><b>${t('priv_val')}</b></span></div>`}
          </div>
          ${(() => { const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); const up = (window.CHHOL || []).filter(h => h && h.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8); return up.length ? `<div class="hol-note">${ic('calendar')}<div><b>${lang === 'bn' ? 'আসন্ন ছুটি — এই দিনগুলোতে ক্লাস বন্ধ' : 'Upcoming holidays — no class on these days'}</b><ul>${up.map(h => `<li><b>${fdate(h.date)}</b> — ${esc(h.name)}</li>`).join('')}</ul></div></div>` : ''; })()}
          <p class="mute sm">${t('sched_note')}</p>
          ${introBand(tc, c.id)}

        <section class="blk" data-cdp="reviews"><h2>${t('reviews')}</h2>
          ${revs.length ? `<div class="grid grid-r2">${revs.map(reviewCard).join('')}</div>` : `<p class="mute">${t('no_reviews')}</p>`}</section>

        <section class="blk pol" data-cdp="policy"><h2>${t('policies')}</h2>
          <div class="pol-g"><a href="/policies/refund">${t('p_refund')}${ic('arrow')}</a><a href="/policies/payment">${t('p_payment')}${ic('arrow')}</a><a href="/policies/terms">${t('p_terms')}${ic('arrow')}</a></div></section>

        </div>
        ${sameT.length ? `<section class="blk"><h2>${t('related')}</h2><div class="grid grid-c2">${sameT.map(courseCard).join('')}</div></section>` : ''}
      </div>
      <aside class="cd-side"><div class="checkout" id="checkout">${checkoutCard(c)}</div></aside>
    </div>
    ${buyBlock(byId(COURSES, secPick(c)) || c) ? '' : `<div class="mbar"><div><small>${c.free ? t('co_title') : planLabel(k.opt)}</small><b id="mbar-p">${c.free ? t('free_c') : money(k.now)}</b></div><button class="btn btn-p" data-act="enroll">${t(c.free ? 'enroll_free' : c.formats[0] === 'one' ? 'enroll_one' : 'enroll_grp')}</button></div>`}`;
  }

  /* the tab bar follows the page: the tab of the part you are reading is the lit one */
  let spyBusy = false;
  function spyTabs() {
    if (spyBusy) return; spyBusy = true;
    requestAnimationFrame(() => {
      spyBusy = false;
      const nav = document.querySelector('.sticky-tabs'); if (!nav) return;
      const hd = $('.hd'); nav.style.top = (hd ? hd.offsetHeight : 64) + 'px';
      const line = (hd ? hd.offsetHeight : 64) + nav.offsetHeight + 24; let cur = null;
      nav.querySelectorAll('.cd-tab').forEach(b => {
        const k = b.dataset.tab, el = b.dataset.act === 'cdtab' ? document.querySelector('[data-cdp="' + k + '"]') : document.getElementById(k);
        if (!el) return; const r = el.getBoundingClientRect(); const seen = !el.classList.contains('tp-card') || (r.left < window.innerWidth - 40 && r.right > 40); if (r.top <= line && seen) cur = b;
      });
      if (!cur) cur = nav.querySelector('.cd-tab');
      nav.querySelectorAll('.cd-tab').forEach(b => { const on = b === cur; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
      try { const sc = nav; const l = cur.offsetLeft - (sc.clientWidth - cur.offsetWidth) / 2; if (Math.abs(sc.scrollLeft - l) > 4) sc.scrollLeft = l; } catch (e) { /* ignore */ }
    });
  }
  window.addEventListener('scroll', spyTabs, { passive: true });
  window.addEventListener('resize', spyTabs);

  function refreshCheckout() {
    const c = byId(COURSES, CO.id); const box = $('#checkout'); if (!box) return;
    box.innerHTML = checkoutCard(c);
    const mb = $('#mbar-p'); if (mb) mb.textContent = c.free ? t('free_c') : money(calc(c, CO).now);
  }

  /* locked = the user must finish this form; the backdrop, the X and Escape do not close it (used for the
     mandatory name + mobile-number form after sign-in). */
  function openModal(html, cls = '', locked) {
    closeModal(true);
    const m = document.createElement('div'); m.className = 'modal' + (locked ? ' m-lock' : ''); m.id = 'modal';
    m.innerHTML = `<div class="m-bg"${locked ? '' : ' data-act="close"'}></div><div class="m-box ${cls}" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
    document.body.appendChild(m); document.body.classList.add('noscroll');
    const box = $('.m-box', m); box.focus(); prefillAuth();
  }
  function closeModal(force) { const m = $('#modal'); if (!m) return; if (m.classList.contains('m-lock') && !force) return; m.remove(); document.body.classList.remove('noscroll'); }

  /* ---------- "Updating…" popup ----------
     While the portals save something (a write to /api/…) a small popup with a spinner says it is updating, so the page is never just blank.
     It stays up through the page reload that follows a save (a read within a moment of the save), then goes away before the "done" popup.
     Background reads, chat and attendance calls never show it. */
  (function busy() {
    const nf = window.fetch; if (!nf || window.__chBusy) return; window.__chBusy = true;
    const SKIP = /"act":"(list|counts|attend|attendance|download|send|upload)"/;
    let n = 0, showT = 0, hideT = 0, lastEnd = 0, el = null;
    const draw = () => {
      if (!el) { el = document.createElement('div'); el.id = 'ch-busy'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
      el.innerHTML = '<div class="ch-busy-b"><span class="ch-spin" aria-hidden="true"></span><b>' + (lang === 'bn' ? 'আপডেট হচ্ছে…' : 'Updating…') + '</b></div>';
      el.className = 'on';
    };
    const hide = () => { if (el) el.className = ''; };
    const begin = () => { n++; clearTimeout(hideT); if (n === 1 && !(el && el.className === 'on')) { clearTimeout(showT); showT = setTimeout(draw, 350); } };
    const end = () => { n = Math.max(0, n - 1); lastEnd = Date.now(); if (n === 0) { clearTimeout(showT); hideT = setTimeout(hide, 700); } };
    window.fetch = function (input, opt) {
      let track = false;
      try {
        const m = String((opt && opt.method) || (input && input.method) || 'GET').toUpperCase();
        const u = String((input && input.url) || input || '').replace(location.origin, '');
        const inPortal = /^#[stai]-/.test(location.hash), api = /^\/api\//.test(u) && !/^\/api\/(eps|config|track|pixel)/.test(u);
        if (inPortal && api) track = m !== 'GET' ? !(opt && typeof opt.body === 'string' && SKIP.test(opt.body)) : (Date.now() - lastEnd < 2500 && !!lastEnd);
      } catch (e) { track = false; }
      if (!track) return nf.apply(this, arguments);
      begin();
      return nf.apply(this, arguments).finally(end);
    };
  })();

  /* ---------- the "done" popup ----------
     One confirmation for every finished submit / upload / purchase, on the site and in the student and teacher
     portals: a tick, what happened, and one OK button (it redraws the page, or goes where o.home says).
     o: { title, home, homeLabel, extra (trusted html), keep: survive the page change that follows, only: unused } */
  window.CHOK = (msg, o) => {
    o = o || {};
    const bnL = lang === 'bn', signed = !!authUser();
    /* One OK button. With a destination (o.home, e.g. "My courses" after a purchase) it goes there; otherwise it closes
       the popup and redraws the page the person is on, so what they just changed shows straight away. */
    const okLbl = o.homeLabel || (bnL ? 'ঠিক আছে' : 'OK');
    openModal(`<div class="okp" role="status"><span class="done-i">${ic('check')}</span>
      <h3>${esc(o.title || (bnL ? 'সফলভাবে সম্পন্ন হয়েছে' : 'Done successfully'))}</h3>
      <p>${esc(msg || '')}</p>${o.extra || ''}
      <div class="btns">${o.home ? `<a class="btn btn-p" href="${o.home}" data-act="close">${okLbl}</a>` : `<button type="button" class="btn btn-p" data-act="okrefresh">${okLbl}</button>`}</div></div>`, 'm-ok');
    const m = $('#modal'); if (m && o.keep) m.dataset.keep = '1';
  };
  function enrollModal() {
    const c = byId(COURSES, CO.id), k = calc(c, CO);
    const chans = [['bkash', t('ch_bkash')], ['ssl', t('ch_ssl')], ['cash', t('ch_cash')]];
    openModal(`<button class="m-x" data-act="close" aria-label="${t('close')}">${ic('close')}</button>
      <h3>${t('enroll_t')}</h3>
      <p class="mute sm">${esc(L(c.title))} · ${esc(ctName(CO.fmt))} · ${planLabel(k.opt)}</p>
      <form data-form="enroll" novalidate>
        ${fld({ name: 'en_name', label: t('f_name'), req: true, auto: 'name' })}
        ${phoneFld({ name: 'en_phone', label: t('f_phone'), req: true })}
        ${fld({ name: 'en_ref', label: t('f_ref'), ph: 'CHAATRO-XXXX' })}
        <fieldset class="co-g"><legend>${t('pay_channel')}</legend>${chans.map((x, i) => `<label class="opt ${i === 0 ? 'on' : ''}"><input type="radio" name="chan" value="${x[0]}" ${i === 0 ? 'checked' : ''}><span><b>${x[1]}</b></span></label>`).join('')}</fieldset>
        <dl class="sum"><div class="tot"><dt>${t('sum_total')}</dt><dd>${money(k.total)}</dd></div><div class="now"><dt>${k.one ? t('sum_now') : t('sum_first')}</dt><dd>${money(k.now)}</dd></div></dl>
        <button class="btn btn-p btn-block btn-lg" type="submit">${t('confirm_pay')}</button>
      </form>`, 'm-sm');
  }

  /* ---------- teachers ---------- */
  /* the organisations the live teachers actually belong to. Mentors type their own now, so the filter is built
     from what they wrote rather than from a fixed list that would never match (and used to return nothing). */
  const instsOf = x => [L(x.feat) || L(x.inst), L(x.inst2)].filter(Boolean);
  /* /mentors/cadet: the institution list holds cadet colleges only, one tidy name each whatever the spelling */
  const CADET_NAMES = [['Barishal', 'বরিশাল', /bari[sh]+al|বরিশাল/i], ['Cumilla', 'কুমিল্লা', /[ck][ou]mill?ah?|কুমিল্লা/i], ['Faujdarhat', 'ফৌজদারহাট', /fou?j[a-z]*hat|faujd[a-z]*hat|ফৌজদারহাট/i], ['Feni Girls', 'ফেনী গার্লস', /feni|ফেনী/i], ['Jhenaidah', 'ঝিনাইদহ', /jh?en[a-z]*dah|ঝিনাইদহ/i], ['Joypurhat Girls', 'জয়পুরহাট গার্লস', /joypur|জয়পুরহাট/i], ['Mirzapur', 'মির্জাপুর', /mirzapur|মির্জাপুর/i], ['Mymensingh Girls', 'ময়মনসিংহ গার্লস', /m[yo]men[a-z]*sh?ing|ময়মনসিংহ/i], ['Pabna', 'পাবনা', /pabna|পাবনা/i], ['Rajshahi', 'রাজশাহী', /rajshahi|রাজশাহী/i], ['Rangpur', 'রংপুর', /rangpur|রংপুর/i], ['Sylhet', 'সিলেট', /sylhet|সিলেট/i]];
  const cadetCollegesOf = x => { const text = instsOf(x).concat(((x.web || {}).edu || []).map(e => (e.t || '') + ' ' + (e.o || ''))).filter(v => /cadet[\s-]*col+[ea]ge|ক্যাডেট[\s-]*কলেজ/i.test(v)); return CADET_NAMES.filter(c => text.some(v => c[2].test(v))).map(c => lang === 'bn' ? c[1] + ' ক্যাডেট কলেজ' : c[0] + ' Cadet College'); };
  const filterInsts = x => cadetOnly() ? cadetCollegesOf(x) : instsOf(x);
  function instChoices() {
    const seen = new Map();
    listedMentors().forEach(x => filterInsts(x).forEach(v => { const k = v.trim(); if (k && !seen.has(k.toLowerCase())) seen.set(k.toLowerCase(), k); }));
    return [...seen.values()].sort((a0, b0) => a0.localeCompare(b0));
  }
  /* what a mentor teaches, in both languages: the subjects of the profile, and the subjects, programs and titles of the live courses */
  const teachWords = x => {
    const cs = liveCourses().filter(c => c.teacher === x.id), out = [];
    new Set(x.subs.concat(cs.map(c => c.subject))).forEach(id => { const s = SUBJECTS.find(y => y.id === id); if (s) out.push(s.bn, s.en); });
    cs.forEach(c => { const g = PROGRAMS.find(y => y.id === c.program); if (g) out.push(g.bn, g.en, (g.s || {}).bn, (g.s || {}).en); out.push((c.title || {}).bn, (c.title || {}).en); });
    return out;
  };
  /* /mentors/cadet lists only the cadet mentors (server/catalog.js decides who is one) */
  const cadetOnly = () => !!route().cadet;
  const listedMentors = () => cadetOnly() ? teachersRanked().filter(x => x.cadet) : teachersRanked();
  function teachersFiltered() {
    const q = TF.q.toLowerCase().trim();
    return listedMentors().filter(x => (TF.inst === 'all' || filterInsts(x).some(v => v.toLowerCase() === TF.inst.toLowerCase()))
      && (TF.subject === 'all' || x.subs.includes(TF.subject))
      && (!q || [x.n.bn, x.n.en, x.inst.bn, x.inst.en, (x.inst2 || {}).bn, (x.inst2 || {}).en, x.dept.bn, x.dept.en].concat(teachWords(x)).filter(Boolean).join(' ').toLowerCase().includes(q)));
  }
  function teachersGrid() {
    const l = teachersFiltered(); const box = $('#tresults'); if (!box) return;
    $('#tcount').textContent = num(l.length) + ' ' + t('teachers_found');
    box.innerHTML = l.length ? l.map(teacherCard).join('') : `<div class="empty"><h3>${t('empty_t')}</h3><p>${t('empty_d')}</p></div>`;
  }
  function viewTeachers() {
    const cadet = cadetOnly(), title = t(cadet ? 'nc_mt' : 'nav_teachers');
    return (cadet ? ncStrip() : '') + pagehead(title, t(cadet ? 'nc_md' : 'teachers_d'), `<span>/</span><span>${title}</span>`) +
      (cadet ? `<div class="wrap ncb-all"><a class="btn btn-o btn-sm" href="/mentors">${t('all_teachers')}</a></div>` : '') +
      (!pubTeachers().length ? soonSec() : sec('sec-filter', '', finder(`<div class="fb" role="search"><div class="fb-top"><label class="srch" for="t-q">${ic('search')}<input id="t-q" data-tf="q" type="search" value="${esc(TF.q)}" placeholder="${t('t_ph')}" autocomplete="off"></label></div>
      <div class="fb-row">
        ${instChoices().length > (cadetOnly() ? 0 : 1) ? sel('t-inst', t('t_inst'), [['all', t('all')]].concat(instChoices().map(i => [i, i])), TF.inst).replace('data-f="t-inst"', 'data-tf="inst"') : ''}
        ${sel('t-subj', t('f_subject'), SUBJ_FILTER(), TF.subject).replace('data-f="t-subj"', 'data-tf="subject"')}
      </div></div>`) + `<div class="rhead" aria-live="polite"><b id="tcount"></b></div><div class="grid grid-t" id="tresults"></div>`));
  }

  /* webinars: the list (/webinars) and one webinar's own page with its registration form (/webinar/<name>-<id>); filled by js/webinar.js */
  function viewWeb(one) {
    setTimeout(() => { if (window.CHWEB) CHWEB.mount(); }, 0);
    return `<section class="sec"><div class="wrap" id="web-root" data-one="${esc(one || '')}"><p class="mute">${lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…'}</p></div></section>`;
  }
  /* professional services: the application page (#become-professional) and the professional's own page (#professional); filled by js/pro.js */
  function viewPro(kind) {
    setTimeout(() => { if (window.CHPRO) CHPRO.mount(kind); }, 0);
    return `<section class="sec"><div class="wrap" id="pro-root" data-kind="${kind}"><p class="mute">${lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…'}</p></div></section>`;
  }
  /* affiliate partners: the application page (#become-affiliate) and the partner's page (#affiliate); filled by js/affiliate.js */
  function viewAff(kind) {
    setTimeout(() => { if (window.CHAFF) CHAFF.mount(kind); }, 0);
    return `<section class="sec"><div class="wrap" id="aff-root" data-kind="${kind}"><p class="mute">${lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…'}</p></div></section>`;
  }
  /* free introductory class pages (#demo, #demo-<id>): the page is filled by js/demo-book.js */
  function viewDemo(id) {
    setTimeout(() => { if (window.CHDEMO) CHDEMO.mount(id || ''); }, 0);
    return `<section class="sec"><div class="wrap" id="demo-root"><p class="mute">${lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…'}</p></div></section>`;
  }

  function viewTeacher(id) {
    const tc = byId(TEACHERS, id); if (!tc || tc.off) return view404();
    const cs = liveCourses().filter(c => c.teacher === tc.id), soon = lang === 'bn' ? 'কোর্স শিগগিরই আসছে' : 'Courses coming soon';
    const revs = REVIEWS.filter(r => cs.some(c => c.id === r.course) || r.teacher === tc.id);
    /* what this teacher has written and an admin has published */
    const posts = BLOG.filter(b => b.tid && b.tid === tc.id);
    return `
    <div class="phead phead-t"><div class="wrap tp-h">
      <div class="tp-av">${avatar(tc, 176)}<div class="tp-cap" aria-hidden="true"><b>${esc(L(tc.n))}${flagMark(tc)}</b>${instList(tc).map(x => `<span>${esc(x)}</span>`).join('')}${[L(tc.dept), L(tc.yr)].filter(Boolean).length ? `<small>${esc([L(tc.dept), L(tc.yr)].filter(Boolean).join(' · '))}</small>` : ''}</div></div>
      <div><nav class="crumbs"><a href="#home">${t('nav_home')}</a><span>/</span><a href="#teachers">${t('nav_teachers')}</a></nav>
        <h1>${esc(L(tc.n))}${flagMark(tc)}</h1>
        <p class="tp-inst">${esc([instOf(tc), L(tc.dept), L(tc.yr)].filter(Boolean).join(' · '))}</p>
        ${tc.web && tc.web.tagline ? `<p class="tp-tag">${esc(tc.web.tagline)}</p>` : ''}
        ${tc.feat ? `<span class="featinst">${ic('check')}${t('featured_inst')}: <b>${esc(L(tc.feat))}</b></span>` : ''}
        <ul class="meta meta-w"><li>${rateN(tc.rating, tc.reviews)}</li><li>${ic('users')}${num(tc.stu)} ${t('students')}</li><li>${ic('clock')}${num(tc.exp)} ${t('yrs_exp')}</li><li>${ic('book')}${cs.length ? num(cs.length) + ' ' + t('courses_n') : soon}</li></ul>
        <div class="vbadges vb-w">${verBadges(tc)}</div>${window.PXB ? PXB.strip(tc) : ''}
        </div>
    </div></div>
    <div class="wrap tp">
      <div class="tp-main">
        ${introBand(tc, '')}
        ${tpNav((m => (cs.length ? m : Object.assign(m, { tabs: m.tabs.filter(x => x[0] !== 'tp-crs') })))(tpModel(tc, revs)))}
        <div id="tp-over"></div>
        ${tc.video && ytId(tc.video) ? `<section class="blk"><h2>${t('intro2')}</h2>${player(tc.video, '', L(tc.n))}</section>` : `<section class="blk"><div class="video"><span class="vplay">${ic('play')}</span><div><b>${t('intro2')}</b><small>${t('video_note_t')}</small></div></div></section>`}
        <section class="blk"><h2>${t('about_teacher')}</h2><p>${esc(L(tc.bio))}</p>
          <div class="tags">${tc.subs.map(s => `<span class="tag">${esc(L(byId(SUBJECTS, s)))}</span>`).join('')}</div></section>
        ${tpSections(tpModel(tc, revs), tc, revs)}
        ${!cs.length ? '' : `<section class="blk" id="tp-crs"><h2>${t('batches')}</h2><div class="bt">${cs.map(c => `<a href="${chCoursePath(c)}"><span><b>${esc(L(c.title))}</b><small>${esc(schedule(c))}</small></span><span class="bt-r"><small>${t('upcoming')}</small><b>${fdate(c.start)}</b></span></a>`).join('')}</div></section>
        <section class="blk"><h2>${t('t_courses')}</h2><div class="grid grid-c2">${cs.map(courseCard).join('')}</div></section>`}
        ${posts.length ? `<section class="blk tp-blog"><h2>${t('tp_blog')}</h2><div class="grid grid-c2">${posts.map(blogCard).join('')}</div></section>` : ''}
      </div>
      ${!cs.length ? `<aside class="tp-side"><div class="checkout"><h3>${soon}</h3><p class="mute sm">${lang === 'bn' ? 'এই মেন্টরের কোর্স এখনো চালু হয়নি।' : 'This mentor has not launched a course yet.'}</p>
        <a class="btn btn-p btn-block" href="#courses">${lang === 'bn' ? 'অন্য কোর্স দেখুন' : 'See other courses'}${ic('arrow')}</a></div></aside>` : `<aside class="tp-side"><div class="checkout"><h3>${t('start_learning')}</h3><p class="mute sm">${t('start_learning_d')}</p>
        <a class="btn btn-p btn-block" href="${chCoursePath(cs[0])}">${t('see_course')}${ic('arrow')}</a>
        <ul class="facts"><li><small>${t('feat_pending')}</small></li></ul></div></aside>`}
    </div>`;
  }

  /* the teacher's profile blocks as one left-to-right carousel: specialty, education, teaching, work, certificates,
     activities, interests, hobbies, and last the rating with the reviews students gave */
  /* what this teacher has filled in, as sections of the profile page (each drawn only when it has something in it) */
  function tpModel(tc) {
    const w = tc.web || {}, B = lang === 'bn';
    const rows = v => (Array.isArray(v) ? v : []).filter(x => x && x.t), words = v => (Array.isArray(v) ? v : []).filter(Boolean);
    const edu = rows(w.edu);
    return { edu: edu.length ? edu : (L(tc.inst) ? [{ t: L(tc.inst), o: L(tc.dept), y: L(tc.yr) }] : []),
      teach: rows(w.teach), work: rows(w.work), certs: rows(w.certs), co: words(w.co), interests: words(w.interests), hobbies: words(w.hobbies),
      tabs: [['tp-over', B ? 'ওভারভিউ' : 'Overview', 1], ['tp-edu', t('education'), 'edu'], ['tp-teach', t('tp_teach'), 'teach'], ['tp-work', t('tp_work'), 'work'], ['tp-cert', B ? 'সনদ, অর্জন ও পুরস্কার' : 'Certificates, Achievements & Awards', 'certs'],
        ['tp-co', B ? 'সহশিক্ষা কার্যক্রম' : 'Extra-curricular', 'co'], ['tp-int', B ? 'আগ্রহ ও শখ' : 'Interests & hobbies', 'ih'], ['tp-rate', B ? 'রেটিং' : 'Ratings', 1], ['tp-crs', B ? 'ব্যাচ ও কোর্স' : 'Batches & courses', 1]] };
  }
  const tpHas = (m, k) => k === 1 || (k === 'ih' ? (m.interests.length || m.hobbies.length) : (k === 'certs' ? m.certs.length : m[k].length));
  function tpNav(m) {
    return `<nav class="cd-tabs sticky-tabs tp-tabs" role="tablist" aria-label="${lang === 'bn' ? 'মেন্টরের তথ্য' : 'Mentor information'}">${m.tabs.filter(x => tpHas(m, x[2])).map(([k, l], i) => `<button type="button" role="tab" class="cd-tab${i === 0 ? ' on' : ''}" data-act="gotab" data-tab="${k}">${esc(l)}</button>`).join('')}</nav>`;
  }
  function tpSections(m, tc, revs) {
    const B = lang === 'bn';
    const tl = (id, key, list) => !list.length ? '' : `<section class="blk tp-sec" id="${id}"><h2>${t(key)}</h2><ol class="tl tl-w">${list.map(x => `<li><b>${esc(x.t)}</b>${x.o ? `<span>${esc(x.o)}</span>` : ''}${x.y ? `<em>${esc(x.y)}</em>` : ''}${x.d ? `<p>${esc(x.d)}</p>` : ''}</li>`).join('')}</ol></section>`;
    const bul = list => `<ul class="tp-bul">${list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    const rate = `<section class="blk tp-sec" id="tp-rate"><h2>${B ? 'রেটিং' : 'Ratings'}</h2>${+tc.rating > 0 ? `<div class="tp-big">${star}<b>${num((+tc.rating || 0).toFixed(1))}</b> <small>${num(tc.reviews || revs.length)} ${B ? 'টি রেটিংয়ের গড়' : ((tc.reviews || revs.length) === 1 ? 'rating' : 'ratings') + ' on average'}</small></div>` : `<p class="mute">${B ? 'এখনো কোনো রেটিং নেই' : 'No ratings yet'}</p>`}${revs.length ? `<div class="grid grid-c2">${revs.map(reviewCard).join('')}</div>` : ''}</section>`;
    const special = ((tc.web || {}).special || []).filter(Boolean);
    return (special.length ? `<section class="blk"><h2>${t('tp_special')}</h2><div class="tags tags-lg">${special.map(x => `<span class="tag">${ic('award')}${esc(x)}</span>`).join('')}</div></section>` : '')
      + tl('tp-edu', 'education', m.edu) + tl('tp-teach', 'tp_teach', m.teach) + tl('tp-work', 'tp_work', m.work)
      + (m.certs.length ? `<section class="blk tp-sec" id="tp-cert"><h2>${B ? 'সনদ, অর্জন ও পুরস্কার' : 'Certificates, Achievements & Awards'}</h2><div class="cgrid">${m.certs.map(x => `<div class="ccert">${ic('award')}<div><b>${esc(x.t)}</b>${x.o ? `<small>${esc(x.o)}</small>` : ''}${x.y ? `<em>${esc(x.y)}</em>` : ''}</div></div>`).join('')}</div></section>` : '')
      + (m.co.length ? `<section class="blk tp-sec" id="tp-co"><h2>${t('cocur')}</h2>${bul(m.co)}</section>` : '')
      + (m.interests.length || m.hobbies.length ? `<section class="blk tp-sec" id="tp-int"><h2>${B ? 'আগ্রহ ও শখ' : 'Interests & hobbies'}</h2><div class="tp-ih">${m.interests.length ? `<div><h3>${t('tp_interest')}</h3>${bul(m.interests)}</div>` : ''}${m.hobbies.length ? `<div><h3>${t('tp_hobby')}</h3>${bul(m.hobbies)}</div>` : ''}</div></section>` : '')
      + rate + socialCard(tc);
  }
  /* the mentor's social icons, one small horizontal card at the very end of the profile; only the networks they filled in */
  const SOCIAL_ICO = {
    facebook: '<path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21z"/>',
    linkedin: '<path d="M6.9 9.2H4V20h2.9zM5.5 4a1.7 1.7 0 100 3.4 1.7 1.7 0 000-3.4zM20 20v-5.9c0-2.9-1.5-4.2-3.6-4.2-1.6 0-2.4.9-2.8 1.5V9.2h-2.9V20h2.9v-6c0-1.6.8-2.4 1.9-2.4 1.1 0 1.7.8 1.7 2.4V20z"/>',
    youtube: '<path d="M21.6 7.2a2.5 2.5 0 00-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 002.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 001.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 001.8-1.8c.4-1.6.4-4.8.4-4.8s0-3.2-.4-4.8zM10 15V9l5.2 3z"/>',
    tiktok: '<path d="M16.6 3h-3v11.6a2.6 2.6 0 11-2.6-2.6c.3 0 .5 0 .8.1V9a5.6 5.6 0 105.8 5.6V8.8a7 7 0 004 1.3V7.1a4 4 0 01-4-4.1z"/>',
    instagram: '<path d="M12 7.3A4.7 4.7 0 1016.7 12 4.7 4.7 0 0012 7.3zm0 7.7a3 3 0 113-3 3 3 0 01-3 3zM17 6a1.1 1.1 0 101.1 1.1A1.1 1.1 0 0017 6z"/><path d="M16 2H8a6 6 0 00-6 6v8a6 6 0 006 6h8a6 6 0 006-6V8a6 6 0 00-6-6zm4 14a4 4 0 01-4 4H8a4 4 0 01-4-4V8a4 4 0 014-4h8a4 4 0 014 4z"/>',
  };
  const SOCIAL_NAME = { facebook: 'Facebook', linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
  function socialCard(tc) {
    const so = (tc.web && tc.web.social) || {};
    const list = Object.keys(SOCIAL_ICO).filter(k => typeof so[k] === 'string' && /^https:\/\//i.test(so[k]));
    if (!list.length) return '';
    return `<section class="blk tp-sec tp-soc" id="tp-soc"><div class="soc-card"><span class="soc-l">${lang === 'bn' ? esc(L(tc.n)) + '-কে ফলো করুন' : 'Follow ' + esc(L(tc.n))}</span><div class="soc-i">${list.map(k => `<a class="soc-a soc-${k}" href="${esc(so[k])}" target="_blank" rel="noopener noreferrer nofollow" aria-label="${SOCIAL_NAME[k]}" title="${SOCIAL_NAME[k]}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${SOCIAL_ICO[k]}</svg></a>`).join('')}</div></div></section>`;
  }

  /* where a teacher studies or works: both organisations on one line */
  /* a mentor's institutions, one per line on the mentor card */
  const instList = tc => [L(tc.feat) || L(tc.inst), L(tc.inst2)].filter(Boolean);
  const instOf = tc => instList(tc).join(' · ');

  /* ---------- forms ---------- */
  function fld(o) {
    return `<div class="fld ${o.half ? 'half' : ''}"><label for="${o.name}">${o.label}${o.req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</label>
      <input id="${o.name}" name="${o.name}" type="${o.type || 'text'}" ${o.req ? 'required aria-required="true"' : ''} placeholder="${esc(o.ph || '')}" autocomplete="${o.auto || 'off'}" aria-describedby="e-${o.name}">
      <small class="err" id="e-${o.name}" role="alert"></small>${o.hint ? `<small class="hint">${o.hint}</small>` : ''}</div>`;
  }
  /* ---- phone-number field: a country-code selector (default Bangladesh) + the number box ---- */
  const DIAL_DEFAULT = 'BD';
  const flagOf = iso => String(iso || '').toUpperCase().replace(/./g, c => String.fromCodePoint(127397 + c.charCodeAt(0)));
  const dialOf = iso => { const c = (window.COUNTRIES || []).find(x => x[0] === String(iso || '').toUpperCase()); return c ? c[1] : ''; };
  function ccSelect(name, selIso) {
    const list = window.COUNTRIES || [['BD', '880', 'Bangladesh']];
    const sel = String(selIso || DIAL_DEFAULT).toUpperCase();
    return `<select class="cc-sel" name="${name}_cc" aria-label="${t('f_cc')}">${list.map(c => `<option value="${c[0]}" data-dial="${c[1]}"${c[0] === sel ? ' selected' : ''}>${flagOf(c[0])} ${esc(c[2])} (+${c[1]})</option>`).join('')}</select>`;
  }
  function phoneFld(o) {
    return `<div class="fld ${o.half ? 'half' : ''}"><label for="${o.name}">${o.label}${o.req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</label>
      <div class="phone-grp">${ccSelect(o.name, o.cc || DIAL_DEFAULT)}<input id="${o.name}" name="${o.name}" type="tel" ${o.req ? 'required aria-required="true"' : ''} placeholder="${esc(o.ph || '01XXXXXXXXX')}" autocomplete="tel" inputmode="tel" aria-describedby="e-${o.name}"></div>
      <small class="err" id="e-${o.name}" role="alert"></small>${o.hint ? `<small class="hint">${o.hint}</small>` : ''}</div>`;
  }
  /* Bangladesh: accept 01XXXXXXXXX (11, with 0), 1XXXXXXXXX (10, without 0), or +880/880 forms -> canonical 01XXXXXXXXX */
  function normBD(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('880')) d = d.slice(3);
    if (d.length === 10 && d[0] === '1') d = '0' + d;
    return /^01[3-9]\d{8}$/.test(d) ? d : null;
  }
  /* -> { ok, value }. BD stays 01XXXXXXXXX (matches orders/EPS); any other country -> +<dial><number>. */
  function normPhone(iso, raw) {
    const r = String(raw || '').trim();
    if (!r) return { ok: false, value: '' };
    if (String(iso || '').toUpperCase() === 'BD') { const b = normBD(r); return b ? { ok: true, value: b } : { ok: false, value: '' }; }
    const dial = dialOf(iso); let d = r.replace(/\D/g, '');
    if (dial && d.startsWith(dial)) d = d.slice(dial.length);
    d = d.replace(/^0+/, '');
    if (!dial || d.length < 4 || d.length > 14) return { ok: false, value: '' };
    return { ok: true, value: '+' + dial + d };
  }
  /* read a phoneFld on submit: combine the country select + the number box */
  function readPhone(f, name) {
    if (!f || !f.elements) return { ok: false, value: '' };
    const sel = f.elements[name + '_cc'], inp = f.elements[name];
    return normPhone(sel ? sel.value : DIAL_DEFAULT, inp ? inp.value : '');
  }
  /* split a stored phone back into { iso, local } to prefill the field */
  function splitPhone(stored) {
    const s = String(stored || '').trim(); if (!s) return null;
    if (/^01[3-9]\d{8}$/.test(s)) return { iso: 'BD', local: s };
    if (s[0] === '+') {
      const d = s.slice(1);
      const cs = (window.COUNTRIES || []).filter(c => d.startsWith(c[1])).sort((a, b) => b[1].length - a[1].length);
      if (cs.length) return { iso: cs[0][0], local: d.slice(cs[0][1].length) };
    }
    return { iso: 'BD', local: s };
  }

  /* বর্তমান প্রতিষ্ঠান: UGC তালিকার সব বিশ্ববিদ্যালয়ের ড্রপডাউন */
  /* A teacher writes where they study or work, rather than picking from a list — the list could never hold every
     school, college and company. Two boxes: the first is required, the second is there for anyone who belongs to
     two places. Both are shown next to their name on the site. */
  function instFld() {
    return fld({ name: 'institution', label: t('f_inst'), req: true, half: true, ph: t('f_inst_ph') })
      + fld({ name: 'institution2', label: t('f_inst2'), half: true, ph: t('f_inst2_ph') });
  }

  function areaFld(o) {
    return `<div class="fld"><label for="${o.name}">${o.label}${o.req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</label>
      <textarea id="${o.name}" name="${o.name}" rows="${o.rows || 4}" ${o.req ? 'required' : ''} placeholder="${esc(o.ph || '')}" aria-describedby="e-${o.name}"></textarea>
      <small class="err" id="e-${o.name}" role="alert"></small>${o.hint ? `<small class="hint">${o.hint}</small>` : ''}</div>`;
  }
  function selFld(o) {
    return `<div class="fld ${o.half ? 'half' : ''}"><label for="${o.name}">${o.label}${o.req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</label>
      <select id="${o.name}" name="${o.name}" ${o.req ? 'required' : ''} aria-describedby="e-${o.name}">${o.opts.map(x => `<option value="${x[0]}">${esc(x[1])}</option>`).join('')}</select><small class="err" id="e-${o.name}" role="alert"></small></div>`;
  }
  /* A dropdown the applicant opens to tick several options (levels, subjects): a long list stays compact, and the
     summary line shows what is chosen. The values are ordinary checkboxes, so reading the form does not change. */
  /* the tick boxes of one pick-dropdown; an item may carry a third value (a group name) and the list then shows a heading per group */
  function mpItems(name, items) {
    const box = x => `<label class="ck"><input type="checkbox" name="${name}" value="${esc(x[0])}"><span>${esc(x[1])}</span></label>`;
    if (!items.some(x => x[2])) return items.map(box).join('');
    const seen = [], out = [];
    items.forEach(x => { const g = x[2] || ''; if (seen.indexOf(g) < 0) seen.push(g); });
    seen.forEach(g => { out.push(`<div class="mp-grp" data-g="${esc(g)}">${g ? `<b class="mp-gh">${esc(g)}</b>` : ''}${items.filter(x => (x[2] || '') === g).map(box).join('')}</div>`); });
    return out.join('');
  }
  /* type in the box at the top of a long dropdown and only the matching entries stay; a heading with nothing left under it hides too */
  function mpFilter(q) {
    const w = q.closest('.mp-pop'), term = q.value.trim().toLowerCase(); let any = false;
    $$('.ck', w).forEach(l => { const hit = !term || l.textContent.toLowerCase().indexOf(term) >= 0; l.hidden = !hit; if (hit) any = true; });
    $$('.mp-grp', w).forEach(g => { g.hidden = !$$('.ck', g).some(l => !l.hidden); });
    const n = w.querySelector('.mp-none'); if (n) n.hidden = any;
  }
  function pickFld(name, items, label, req, hint) {
    return `<div class="fld mpick" data-mp="${name}"><span class="lbl">${label}${req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</span>
      <details class="mp"><summary class="mp-sum"><span data-mp-txt>${t('mp_none')}</span>${ic('arrow')}</summary>
        <div class="mp-pop">${items.length > 12 ? `<input type="search" class="mp-q" placeholder="${esc(t('mp_search'))}" aria-label="${esc(t('mp_search'))}" autocomplete="off">` : ''}${mpItems(name, items)}<p class="mp-none" hidden>${t('mp_nomatch')}</p></div>
      </details>${hint ? `<small class="hint">${hint}</small>` : ''}<small class="err" id="e-${name}" role="alert"></small></div>`;
  }
  /* keep every dropdown's summary line in step with its ticked boxes */
  function mpSync(root) {
    $$('.mpick', root || document).forEach(w => {
      const picked = $$('input[type=checkbox]:checked', w).map(i => i.nextElementSibling ? i.nextElementSibling.textContent : '');
      const out = w.querySelector('[data-mp-txt]'); if (!out) return;
      out.textContent = !picked.length ? t('mp_none') : picked.length <= 2 ? picked.join(', ') : picked.slice(0, 2).join(', ') + ' +' + num(picked.length - 2);
      w.classList.toggle('mp-on', !!picked.length);
    });
  }
  /* a pick list closes when the visitor clicks anywhere outside it, or presses Escape */
  document.addEventListener('click', e => { $$('details.mp[open]').forEach(d => { if (!d.contains(e.target)) d.removeAttribute('open'); }); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('details.mp[open]').forEach(d => d.removeAttribute('open')); });
  function checks(name, items, label, req) {
    return `<fieldset class="fld cks" id="${name}"><legend>${label}${req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</legend><div class="ck-g">${items.map(x => `<label class="ck"><input type="checkbox" name="${name}" value="${x[0]}"><span>${esc(x[1])}</span></label>`).join('')}</div><small class="err" id="e-${name}" role="alert"></small></fieldset>`;
  }

  /* uploads */
  const UP = { cv: [], idDoc: [], certs: [], photo: [] };
  const UCFG = {
    cv: { accept: '.pdf,.doc,.docx', ext: /\.(pdf|docx?)$/i, max: 5, multiple: false },
    idDoc: { accept: '.pdf,.jpg,.jpeg,.png', ext: /\.(pdf|jpe?g|png)$/i, max: 5, multiple: false },
    certs: { accept: '.pdf,.jpg,.jpeg,.png', ext: /\.(pdf|jpe?g|png)$/i, max: 5, multiple: true },
    /* a phone-camera picture is often 3-8 MB: it is made small in the browser before it is sent (shrinkPhoto), so a large one is welcome */
    photo: { accept: '.jpg,.jpeg,.png', ext: /\.(jpe?g|png)$/i, max: 20, multiple: false, shrink: true },
  };
  /* Make a picture small enough to upload in a few seconds on a slow phone connection: longest side 1200px, JPEG.
     Gives back a File, or null when the browser could not read the picture (the caller then keeps the original). */
  async function shrinkPhoto(file) {
    try {
      let src, w, h;
      if (window.createImageBitmap) { try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { src = null; } }
      if (!src) {
        const url = URL.createObjectURL(file);
        try { src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
      }
      w = src.width || src.naturalWidth; h = src.height || src.naturalHeight; if (!w || !h) return null;
      const k = Math.min(1, 1200 / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cw, ch); cx.drawImage(src, 0, 0, cw, ch);
      if (src.close) src.close();
      const blob = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', 0.85));
      if (!blob || !blob.size) return null;
      if (blob.size >= file.size && file.size <= 5 * 1048576) return null;   /* already small: keep the original as it is */
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch (e) { return null; }
  }
  const fsize = b => b > 1048576 ? num((b / 1048576).toFixed(1)) + ' MB' : num(Math.max(1, Math.round(b / 1024))) + ' KB';
  function fileList(k) {
    return UP[k].map((f, i) => `<li>${ic('file')}<span><b>${esc(f.name)}</b><small>${fsize(f.size)}</small></span><button type="button" data-act="rmfile" data-k="${k}" data-i="${i}" aria-label="${t('remove')}">${ic('trash')}</button></li>`).join('');
  }
  function dz(k, label, hint, req) {
    const c = UCFG[k];
    return `<div class="fld"><span class="lbl" id="l-${k}">${label}${req ? '<b class="rq" aria-hidden="true"> *</b>' : ''}</span>
      <div class="dz" data-dz="${k}"><input class="sr" type="file" id="u-${k}" data-up="${k}" accept="${c.accept}" ${c.multiple ? 'multiple' : ''} aria-labelledby="l-${k}">
        <label for="u-${k}" class="dz-box">${ic('upload')}<span><b>${t('dz_pick')}</b><small>${hint}</small></span></label>
        <ul class="fl" id="fl-${k}">${fileList(k)}</ul></div><small class="err" id="e-${k}" role="alert"></small></div>`;
  }
  async function addFiles(k, files) {
    const c = UCFG[k], err = $('#e-' + k); let msg = '';
    for (let f of Array.from(files)) {
      if (!c.ext.test(f.name)) { msg = t('err_type') + ' (' + c.accept.replace(/\./g, '').replace(/,/g, ', ').toUpperCase() + ')'; continue; }
      if (f.size > c.max * 1048576) { msg = t('err_size') + ' ' + num(c.max) + ' MB'; continue; }
      if (c.shrink) {
        const small = await shrinkPhoto(f); if (small) f = small;
        /* the picture could not be made smaller here: the store takes at most 5 MB */
        else if (f.size > 5 * 1048576) { msg = t('err_size') + ' ' + num(5) + ' MB'; continue; }
      }
      if (!c.multiple) UP[k] = []; if (UP[k].length < 6) UP[k].push({ name: f.name, size: f.size, file: f });
    }
    if (err) err.textContent = msg;
    const ul = $('#fl-' + k); if (ul) ul.innerHTML = fileList(k);
  }

  const subjOn = () => SUBJECTS.filter(s => !s.hidden);   /* a subject the admin hid is not offered anywhere */
  /* the subject pick-list is in two parts: school and college subjects, then skills; "Other" stays last, under no heading */
  const SUBJ_OPTS = () => {
    const all = subjOrder(), acad = all.filter(s => s.grp !== 'skill' && s.id !== 'other'), skill = all.filter(s => s.grp === 'skill'), other = all.filter(s => s.id === 'other');
    return acad.map(s => [s.id, L(s), t('grp_acad')]).concat(skill.map(s => [s.id, L(s), t('grp_skill')]), other.map(s => [s.id, L(s), '']));
  };
  const PROG_OPTS = () => PROGRAMS.filter(p => !p.hidden).map(p => [p.id, L(p.s)]);
  /* the teacher application uses the same three values a course does (c.medium), so the two line up */
  const VERSION_OPTS = () => Object.keys(MEDIUMS).map(k => [k, lang === 'bn' ? MEDIUMS[k][0] : MEDIUMS[k][1]]);
  const DIST = ['ঢাকা', 'চট্টগ্রাম', 'রাজশাহী', 'খুলনা', 'বরিশাল', 'সিলেট', 'রংপুর', 'ময়মনসিংহ', 'কুমিল্লা', 'অন্য জেলা'];
  const DIST_EN = ['Dhaka', 'Chattogram', 'Rajshahi', 'Khulna', 'Barishal', 'Sylhet', 'Rangpur', 'Mymensingh', 'Cumilla', 'Other district'];

  /* An admin account must not apply to teach: approving the application would turn the admin's own account into a
     teacher and take the admin panel away from them. The server refuses it too (api/forms.js). */
  const adminGate = () => {
    const A = window.CHAUTH; if (!A || !A.user || !A.roleLoaded || A.role !== 'admin') return '';
    return `<div class="done-w"><div class="done"><span class="done-i">${ic('close')}</span>
      <h3>${lang === 'bn' ? 'অ্যাডমিন অ্যাকাউন্ট দিয়ে আবেদন করা যায় না' : 'An admin account cannot apply'}</h3>
      <p>${lang === 'bn' ? 'আপনি এখন অ্যাডমিন অ্যাকাউন্টে লগইন করা আছেন। আবেদন অনুমোদিত হলে এই অ্যাকাউন্টটিই মেন্টর অ্যাকাউন্ট হয়ে যেত এবং আপনি অ্যাডমিন প্যানেল হারাতেন। মেন্টর হিসেবে আবেদন করতে আলাদা একটি অ্যাকাউন্ট ব্যবহার করুন।' : 'You are signed in with an admin account. If the application were approved this same account would become a mentor account and you would lose the admin panel. Please use a separate account to apply as a mentor.'}</p>
      <div class="btns"><a class="btn btn-o btn-lg" href="#a-home">${lang === 'bn' ? 'অ্যাডমিন প্যানেলে যান' : 'Go to the admin panel'}</a></div>
    </div></div>`;
  };

  function viewBecome() {
    /* The teacher application must be linked to a real account, so the admin's approval can turn THAT account into a
       teacher. The server only attaches the account id when the form is submitted while logged in (api/forms.js). So
       when the visitor is not logged in we show a Google login first, and the form only after they are signed in. */
    const gate = `<div class="done-w"><div class="done"><span class="done-i">${ic('award')}</span>
      <h3>${lang === 'bn' ? 'আগে লগইন করুন' : 'Please log in first'}</h3>
      <p>${lang === 'bn' ? 'মেন্টর হিসেবে আবেদন করতে হলে আগে আপনার Google অ্যাকাউন্ট দিয়ে লগইন করুন। এতে আবেদনটি আপনার অ্যাকাউন্টের সঙ্গে যুক্ত থাকে, আর অ্যাডমিন অনুমোদন দিলে আপনি সরাসরি মেন্টর অ্যাক্সেস পান।' : 'To apply as a mentor, please log in with your Google account first. That links the application to your account, so once an admin approves it you get mentor access right away.'}</p>
      <div class="btns"><button class="btn btn-p btn-lg" type="button" data-google>${gIcon}${lang === 'bn' ? 'Google দিয়ে লগইন করুন' : 'Log in with Google'}</button></div>
      <p class="mute sm">${lang === 'bn' ? 'লগইনের পর আবার এই পেজে (“মেন্টর হন”) ফিরে এলে আবেদন ফর্মটি দেখতে পাবেন।' : 'After logging in, come back to this page (“Become a mentor”) and the application form will appear.'}</p>
    </div></div>`;
    /* Someone who is not signed in cannot fill the form, so the Google login comes FIRST: the hero button logs
       them in straight away, and the application block (with the login panel in it) sits right under the hero,
       above the "how it works" steps. Once signed in, the page reads in its normal order. */
    const stepsSec = `${sec('', sechead(t('bt_steps_t'), t('bt_steps_d')), `<ol class="steps">${[1, 2, 3, 4, 5].map(i => `<li><span class="sn">${num(i)}</span><b>${t('bt_s' + i + 't')}</b><p>${t('bt_s' + i + 'd')}</p></li>`).join('')}</ol>`)}`;
    const applySec = `    ${sec('sec-soft', '', `<div class="bt-wrap" id="apply">
      <div class="bt-side"><h2>${t('bt_form_t')}</h2><p>${t('bt_form_d')}</p>
        <h4>${t('bt_need')}</h4><ul class="outs"><li>${ic('file')}${t('bt_n1')}</li><li>${ic('file')}${t('bt_n2')}</li><li>${ic('file')}${t('bt_n3')}</li><li>${ic('file')}${t('bt_n4')}</li></ul>
        <p class="mute sm">${t('bt_note')}</p></div>
      <div class="bt-form" id="bt-form-wrap">${adminGate() ? adminGate() : authUser() ? `<form data-form="teacher" novalidate>${HP}
        <h3 class="fs-t">${t('fs_personal')}</h3>
        <div class="row">${fld({ name: 'fullName', label: t('f_name'), req: true, half: true, auto: 'name' })}${phoneFld({ name: 'phone', label: t('f_phone'), req: true, half: true })}</div>
        <div class="row"><div class="fld half"><span class="lbl">${t('f_email')}</span><p class="lockv">${esc((authUser() || {}).email || '')} <small>${lang === 'bn' ? '(আপনার অ্যাকাউন্টের ইমেইল — বদলানো যায় না)' : '(your account e-mail — cannot be changed)'}</small></p><input type="hidden" name="email" value="${esc((authUser() || {}).email || '')}"></div>${selFld({ name: 'district', label: t('f_district'), req: true, half: true, opts: [['', t('choose')]].concat(DIST.map((d, i) => [d, lang === 'bn' ? d : DIST_EN[i]])) })}</div>

        <h3 class="fs-t">${t('fs_edu')}</h3>
        <div class="row">${instFld()}${fld({ name: 'dept', label: t('f_dept'), req: true, half: true })}</div>
        <div class="row">${selFld({ name: 'status', label: t('f_status'), req: true, half: true, opts: [['', t('choose')]].concat(['student', 'grad', 'faculty', 'freelancer', 'artist', 'musician', 'entrepreneur', 'corporate', 'professional', 'other'].map(k => [k, t('st_' + k)])) })}${selFld({ name: 'year', label: t('f_year'), half: true, opts: [['', t('choose')]].concat(Array.from({ length: 86 }, (_, i) => { const y = String(2035 - i); return [y, num(y)]; })) })}</div>

        <h3 class="fs-t">${t('fs_teach')}</h3>
        ${checks('versions', VERSION_OPTS(), t('f_versions'), false)}
        ${pickFld('programs', PROG_OPTS(), t('f_programs'), true, t('f_programs_h'))}
        ${pickFld('subjects', SUBJ_OPTS(), t('f_subjects'), true, t('f_subjects_h'))}
        <div id="subjOther-wrap" hidden>${fld({ name: 'subjectsOther', label: t('f_subj_other'), ph: t('f_subj_other_ph') })}</div>
        <div class="row">${fld({ name: 'exp', label: t('f_exp') + (lang === 'bn' ? ' (কত বছর)' : ' (years)'), half: true, type: 'number', ph: lang === 'bn' ? 'যেমন ২ (নতুন হলে ০)' : 'e.g. 2 (0 if new)', hint: lang === 'bn' ? 'সংখ্যায় লিখুন' : 'Type the number of years' })}</div>
        ${areaFld({ name: 'bio', label: t('f_bio'), req: true, ph: t('f_bio_ph'), rows: 4 })}

        <h3 class="fs-t">${t('fs_docs')}</h3>
        ${dz('cv', t('u_cv'), t('u_cv_h'), true)}
        ${dz('idDoc', t('u_id'), t('u_id_h'), true)}
        ${dz('certs', t('u_cert'), t('u_cert_h'), false)}
        ${dz('photo', t('u_photo'), t('u_photo_h'), true)}

        <h3 class="fs-t">${t('fs_ref')}</h3>
        ${fld({ name: 'referral', label: t('f_ref'), ph: 'CHAATRO-XXXX', hint: t('f_ref_h') })}

        <label class="ck agree"><input type="checkbox" name="agree" id="agree"><span>${t('agree')} <a href="#policy-terms">${t('p_terms')}</a></span></label>
        <small class="err" id="e-agree" role="alert"></small>
        <button class="btn btn-p btn-lg btn-block" type="submit">${t('submit_app')}${ic('arrow')}</button>
      </form>` : gate}</div></div>`)}`;
    return `
    <div class="phead phead-bt"><div class="wrap bt-hero">
      <div><nav class="crumbs"><a href="#home">${t('nav_home')}</a><span>/</span><span>${t('nav_become')}</span></nav>
        <h1>${t('bt_t')}</h1><p>${t('bt_d')}</p>
        ${authUser() ? `<button class="btn btn-w btn-lg" data-act="scroll-form">${t('bt_cta')}${ic('arrow')}</button>`
          : `<button class="btn btn-w btn-lg" type="button" data-google>${gIcon}${lang === 'bn' ? 'Google দিয়ে লগইন করে শুরু করুন' : 'Log in with Google to start'}</button>`}</div>
      <ul class="bt-points"><li>${ic('users')}<span><b>${t('bt_p1t')}</b>${t('bt_p1d')}</span></li><li>${ic('calendar')}<span><b>${t('bt_p2t')}</b>${t('bt_p2d')}</span></li><li>${ic('shield')}<span><b>${t('bt_p3t')}</b>${t('bt_p3d')}</span></li></ul>
    </div></div>

    ${authUser() ? stepsSec + applySec : applySec + stepsSec}`;
  }

  /* ---------- save public forms (/api/forms) ---------- */
  const HP = '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">';
  /* A full-page "Submitting…" panel with a spinner, up from the first click until the answer is on screen, so a slow
     upload never looks like nothing happened (and nobody clicks again). Safe to call twice; hide() is always safe. */
  const subBusy = {
    el: null,
    show(msg) {
      if (!this.el) { this.el = document.createElement('div'); this.el.id = 'ch-sub'; this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-live', 'polite'); document.body.appendChild(this.el); }
      this.el.innerHTML = '<div class="ch-busy-b ch-sub-b"><span class="ch-spin" aria-hidden="true"></span><span><b>' + esc(msg) + '</b><small>' + esc(lang === 'bn' ? 'অনুগ্রহ করে অপেক্ষা করুন, পেজটি বন্ধ করবেন না।' : 'Please wait and keep this page open.') + '</small></span></div>';
      this.el.className = 'on';
    },
    hide() { if (this.el) this.el.className = ''; }
  };
  /* where this visitor came from (js/tracking.js); an empty object when unknown. Never throws. */
  const attrOf = () => { try { return window.MP && MP.attribution ? MP.attribution() : {}; } catch (e) { return {}; } };
  /* Send one file to its signed upload address. The file goes with the type the server named (some phones report none, and the
     store refuses a file with no type), and a try that fails on the network or on the store's side is made again, up to 3 times. */
  async function putFile(url, file, mime) {
    for (let n = 0; n < 3; n++) {
      if (n) await new Promise(ok => setTimeout(ok, 900 * n));
      try {
        const fd = new FormData(); fd.append('cacheControl', '3600');
        fd.append('', mime && file.type !== mime ? new Blob([file], { type: mime }) : file, file.name);
        const pr = await fetch(url, { method: 'PUT', body: fd });
        if (pr.ok) return true;
        const tx = await pr.text().catch(() => '');
        if (n && /exist|duplicate/i.test(tx)) return true;   /* an earlier try did arrive; only its answer was lost */
        if (pr.status >= 400 && pr.status < 500 && pr.status !== 408 && pr.status !== 429) return false;   /* refused: trying again changes nothing */
      } catch (e) { /* the connection dropped: try again */ }
    }
    return false;
  }
  async function sendForm(type, data, files, keep) {
    const bn = lang === 'bn', fail = bn ? 'জমা হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন, না হলে hello@chaatro.com-এ ইমেইল করুন।' : 'Not submitted. Please check your internet and try again, or email hello@chaatro.com.';
    subBusy.show(bn ? 'আপনার আবেদন পাঠানো হচ্ছে…' : 'Submitting your application…');
    try {
      const h = { 'Content-Type': 'application/json' };
      try { const tk = window.CHAUTH && CHAUTH.token ? await CHAUTH.token() : null; if (tk) h.Authorization = 'Bearer ' + tk; } catch (e) {}
      const r = await fetch('/api/forms', { method: 'POST', headers: h, body: JSON.stringify({ type, data, attribution: attrOf(), files: files.map(f => ({ key: f.key, name: f.file.name, size: f.file.size })) }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.ok) {
        const code = j && j.error;
        const msg = code === 'ADMIN_CANNOT_APPLY' ? (bn ? 'অ্যাডমিন অ্যাকাউন্ট দিয়ে মেন্টর হিসেবে আবেদন করা যায় না। আলাদা একটি অ্যাকাউন্ট ব্যবহার করুন।' : 'An admin account cannot apply as a mentor. Please use a separate account.')
          : code === 'ALREADY_APPLIED' ? (bn ? 'আপনার একটি আবেদন ইতিমধ্যে জমা আছে। অনুগ্রহ করে অনুমোদনের জন্য অপেক্ষা করুন — অবস্থা মেন্টর পোর্টালে দেখতে পাবেন।' : 'You already have an application on file. Please wait for the review — you can see its status in the mentor portal.')
          : code === 'TOO_MANY' ? (bn ? 'অল্প সময়ে অনেকবার পাঠানো হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' : 'That was sent too many times in a short while. Please try again later.')
          : code === 'BUSY' ? (bn ? 'এখন অনেক অনুরোধ আসছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' : 'Things are busy right now. Please try again in a few minutes.')
          : code === 'LOGIN_REQUIRED' ? (bn ? 'আবেদন করতে আগে লগইন করুন।' : 'Please log in before applying.')
          : r.status === 400 ? (bn ? 'ফর্মের তথ্য ঠিক নেই। সব ঘর আবার দেখুন।' : 'Some details are not valid. Please check the form.') : fail;
        return { ok: false, msg };
      }
      let upFail = 0;
      for (let i = 0; i < files.length; i++) {
        const u = (j.uploads || []).find(x => x.key === files[i].key && !x._used); if (u) u._used = true;
        subBusy.show(bn ? 'ফাইল আপলোড হচ্ছে (' + num(i + 1) + '/' + num(files.length) + ')…' : 'Uploading files (' + (i + 1) + ' of ' + files.length + ')…');
        if (!u || !u.url) { upFail++; continue; }
        if (!(await putFile(u.url, files[i].file, u.mime))) upFail++;
      }
      /* the form is saved: count it as a lead (never for the bots' pretend answer, and a tracking problem never touches the form) */
      try { if (window.MP && j.ref !== 'CHT-X-00000') MP.lead(type === 'teacher' ? 'mentor' : type, j.ref); } catch (e) { /* ignore */ }
      return { ok: true, ref: j.ref, upFail };
    } catch (e) { return { ok: false, msg: fail }; }
    finally { if (!keep) subBusy.hide(); }
  }

  async function teacherSubmit(form) {
    const v = n => (form.elements[n] ? form.elements[n].value.trim() : '');
    const errs = {};
    if (v('fullName').length < 3) errs.fullName = t('e_req');
    if (!readPhone(form, 'phone').ok) errs.phone = t('e_phone');
    ['district', 'institution', 'dept', 'status'].forEach(n => { if (!v(n)) errs[n] = t('e_req'); });
    if (!$$('input[name=programs]:checked', form).length) errs.programs = t('e_programs');
    if (!$$('input[name=subjects]:checked', form).length) errs.subjects = t('e_subj');
    /* "Other" is only a real answer once it is written out */
    if ($$('input[name=subjects]:checked', form).some(x => x.value === 'other') && !v('subjectsOther')) errs.subjectsOther = t('e_req');
    if (v('bio').split(/\s+/).filter(Boolean).length < 20) errs.bio = t('e_bio');
    if (!UP.cv.length) errs.cv = t('e_file');
    if (!UP.idDoc.length) errs.idDoc = t('e_file');
    if (!UP.photo.length) errs.photo = t('e_file');
    if (v('exp') && !(/^\d{1,2}(\.\d)?$/.test(v('exp')) && +v('exp') <= 60)) errs.exp = lang === 'bn' ? 'অভিজ্ঞতা বছরে সংখ্যায় লিখুন (০–৬০)' : 'Enter experience as a number of years (0–60)';
    if (!form.elements.agree.checked) errs.agree = t('e_agree');
    showErrors(form, errs);
    if (Object.keys(errs).length) return;
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true; btn.innerHTML = '<span class="ch-spin ch-spin-s" aria-hidden="true"></span> ' + esc(lang === 'bn' ? 'জমা হচ্ছে…' : 'Submitting…'); const btnHtml = t('submit_app') + ic('arrow');
    const vals = n => $$('input[name=' + n + ']:checked', form).map(x => x.value);
    /* the picture goes first: it is small, and it is the file the admin and the public profile need most */
    const files = ['photo', 'cv', 'idDoc', 'certs'].reduce((a, k) => a.concat(UP[k].filter(f => f.file).map(f => ({ key: k, file: f.file }))), []);
    const sent = await sendForm('teacher', { fullName: v('fullName'), phone: readPhone(form, 'phone').value || v('phone'), email: v('email'), district: v('district'), institution: v('institution'), dept: v('dept'), status: v('status'), year: v('year'), subjects: vals('subjects'), programs: vals('programs'), formats: vals('formats'), versions: vals('versions'), subjectsOther: v('subjectsOther'), experience_years: v('exp'), bio: v('bio'), referral: v('referral'), website: v('website') }, files, true);
    if (!sent.ok) { subBusy.hide(); btn.disabled = false; btn.innerHTML = btnHtml; const e = $('#e-agree'); if (e) { e.textContent = sent.msg; e.scrollIntoView({ block: 'center' }); } return; }
    const id = sent.ref;
    const subs = $$('input[name=subjects]:checked', form).map(x => L(byId(SUBJECTS, x.value))).join(', ');
    $('#bt-form-wrap').innerHTML = `<div class="done"><span class="done-i">${ic('check')}</span><h3>${t('done_t')}</h3><p>${t('done_d')}</p>${sent.upFail ? `<p class="err">${lang === 'bn' ? 'আপনার আবেদন জমা হয়েছে, কিন্তু ' + num(sent.upFail) + 'টি ফাইল আপলোড হয়নি। অনুগ্রহ করে ' + id + ' উল্লেখ করে hello@chaatro.com-এ ফাইলগুলো ইমেইল করুন।' : 'Your application is saved, but ' + sent.upFail + ' file(s) did not upload. Please email them to hello@chaatro.com quoting ' + id + '.'}</p>` : ''}
      <dl class="sum"><div><dt>${t('app_id')}</dt><dd>${id}</dd></div><div><dt>${t('f_name')}</dt><dd>${esc(v('fullName'))}</dd></div><div><dt>${t('f_subjects')}</dt><dd>${esc(subs)}</dd></div>
      <div><dt>${t('docs_n')}</dt><dd>${num(UP.cv.length + UP.idDoc.length + UP.certs.length + UP.photo.length)}</dd></div><div class="now"><dt>${t('status')}</dt><dd>${t('pending_v')}</dd></div></dl>
      <ol class="steps steps-s"><li><span class="sn">${num(1)}</span><b>${t('bt_s2t')}</b></li><li><span class="sn">${num(2)}</span><b>${t('bt_s3t')}</b></li><li><span class="sn">${num(3)}</span><b>${t('bt_s4t')}</b></li></ol>
      <a class="btn btn-o" href="#home">${t('back_home')}</a>${authUser() ? ` <a class="btn btn-p" href="#t-home">${lang === 'bn' ? 'মেন্টর পোর্টালে যান' : 'Go to mentor portal'}</a>` : ''}</div>`;
    UP.cv = []; UP.idDoc = []; UP.certs = []; UP.photo = [];
    /* a signed-in applicant now has a pending application: refresh the role so they are routed to the teacher portal */
    if (authUser() && window.CHAUTH && CHAUTH.recheck) { try { await CHAUTH.recheck(); } catch (e) { /* the popup below still shows */ } }
    subBusy.hide();
    {
      const bnL = lang === 'bn', dest = authUser() ? homeHash() : '#home';
      CHOK(bnL ? 'আপনার আবেদন সফলভাবে গ্রহণ করা হয়েছে। আমাদের টিম যাচাই করে আপনাকে জানাবে।' : 'Your application has been successfully received. Our team will review it and get back to you.', {
        title: bnL ? 'আবেদন জমা হয়েছে' : 'Application submitted', keep: true, only: true, home: dest,
        homeLabel: /^#t-/.test(dest) ? (bnL ? 'মেন্টর পোর্টালে যান' : 'Go to mentor portal') : '',
        extra: `<p class="okp-ref">${t('app_id')}: <b>${esc(id)}</b></p>` + (sent.upFail ? `<p class="err">${bnL ? num(sent.upFail) + 'টি ফাইল আপলোড হয়নি — সাপোর্টে পাঠিয়ে দিন।' : sent.upFail + ' file(s) did not upload — please send them to Support.'}</p>` : ''),
      });
      if (authUser() && location.hash !== dest) location.hash = dest;   /* straight to the portal; the popup stays on top */
    }
    $('#apply').scrollIntoView({ block: 'start' });
  }

  function showErrors(form, errs) {
    $$('.err', form).forEach(e => { if (!e.id.match(/^e-(cv|idDoc|certs|photo)$/) || errs[e.id.slice(2)]) e.textContent = errs[e.id.slice(2)] || ''; });
    $$('[aria-invalid]', form).forEach(el => el.removeAttribute('aria-invalid'));
    Object.keys(errs).forEach(n => { const el = form.elements[n] || document.getElementById(n); if (el && el.setAttribute && el.tagName !== 'FIELDSET') el.setAttribute('aria-invalid', 'true'); });
    const first = Object.keys(errs)[0];
    if (first) { const el = document.getElementById(first) || document.getElementById('u-' + first) || form.elements[first]; if (el) { el.scrollIntoView({ block: 'center' }); if (el.focus && el.tagName !== 'FIELDSET') el.focus({ preventScroll: true }); } }
  }

  /* ---------- blog ---------- */
  /* ব্লগ থাম্বনেইল */
  const BART = {
    b1: () => ['#7A3FF0', '#C7A8FF', `<rect x="70" y="34" width="190" height="130" rx="14" fill="#fff"/><rect x="70" y="34" width="190" height="28" rx="14" fill="#E03131"/><rect x="70" y="48" width="190" height="14" fill="#E03131"/><g font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif" font-weight="600" font-size="13" text-anchor="middle">${[['বা', '#FF8A5B'], ['En', '#2F5BE0'], ['∑', '#8C52FF'], ['GK', '#22B8A0']].map((x, i) => `<rect x="${82 + (i % 2) * 88}" y="${72 + Math.floor(i / 2) * 42}" width="80" height="34" rx="8" fill="${x[1]}"/><text x="${122 + (i % 2) * 88}" y="${94 + Math.floor(i / 2) * 42}" fill="#fff">${x[0]}</text>`).join('')}</g><circle cx="108" cy="34" r="5" fill="#fff"/><circle cx="222" cy="34" r="5" fill="#fff"/><g transform="translate(300 96)"><circle r="40" fill="#fff"/><circle r="34" fill="#FFF6D8" stroke="#FFC53D" stroke-width="5"/><path d="M0 -22 V0 L16 10" stroke="#17102B" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="-26" cy="-38" r="10" fill="#FFC53D"/><circle cx="26" cy="-38" r="10" fill="#FFC53D"/></g><g transform="translate(40 150) rotate(-35)"><rect width="90" height="12" rx="3" fill="#FFC53D"/><path d="M90 0 l16 6 l-16 6z" fill="#F2D9B8"/><rect x="-10" width="10" height="12" rx="3" fill="#E03131"/></g>`],
    b2: () => ['#2F5BE0', '#A9C4FF', `<rect x="72" y="26" width="150" height="150" rx="10" fill="#fff"/><path d="M88 54 h118 M88 74 h118 M88 94 h90 M88 114 h118 M88 134 h70" stroke="#D3DEFB" stroke-width="5" stroke-linecap="round"/><g fill="none" stroke="#22B8A0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M92 50 l6 6 l10 -12"/><path d="M92 90 l6 6 l10 -12"/></g><path d="M94 112 l12 12 M106 112 l-12 12" stroke="#E03131" stroke-width="5" stroke-linecap="round"/><circle cx="196" cy="132" r="22" fill="#FFC53D"/><text x="196" y="140" font-size="22" font-weight="600" fill="#17102B" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">A+</text><g transform="translate(300 100)"><rect x="-8" y="-62" width="16" height="12" rx="3" fill="#17102B"/><circle r="44" fill="#fff"/><circle r="36" fill="#EAF0FF" stroke="#2F5BE0" stroke-width="5"/><path d="M0 -26 V0 L18 12" stroke="#E03131" stroke-width="4" fill="none" stroke-linecap="round"/><g stroke="#2F5BE0" stroke-width="3">${[0, 90, 180, 270].map(a => `<path d="M0 -36 V-30" transform="rotate(${a})"/>`).join('')}</g></g>`],
    b3: () => ['#6B34E0', '#E0CCFF', `<rect x="24" y="30" width="160" height="140" rx="16" fill="#fff"/><rect x="216" y="30" width="160" height="140" rx="16" fill="#fff"/>${avs(LOOK.t02, 44, 44, 58)}${avs(RLOOK[3], 102, 90, 58)}<path d="M80 86 l30 20" stroke="#8C52FF" stroke-width="3" stroke-dasharray="4 4"/><text x="104" y="158" font-size="16" font-weight="600" fill="#6B34E0" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">${num('1 : 1')}</text>${avs(LOOK.t01, 270, 40, 54)}${[0, 1, 2, 3, 4, 5].map(i => avs(RLOOK[i + 1], 228 + (i % 3) * 46, 94 + Math.floor(i / 3) * 30, 34)).join('')}<text x="296" y="168" font-size="16" font-weight="600" fill="#6B34E0" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">${num('1 : 7')}</text><circle cx="200" cy="100" r="18" fill="#17102B"/><text x="200" y="106" font-size="14" font-weight="600" fill="#fff" text-anchor="middle" font-family="Plus Jakarta Sans, Anek Bangla, system-ui, sans-serif">vs</text>`],
    b4: () => ['#12907C', '#BFF2E8', `<rect x="40" y="150" width="320" height="14" rx="7" fill="#fff" opacity=".9"/><rect x="100" y="52" width="150" height="96" rx="10" fill="#fff"/><rect x="110" y="62" width="130" height="76" rx="6" fill="#E3FBF5"/>${avs(LOOK.t06, 150, 66, 60)}<rect x="124" y="124" width="26" height="8" rx="4" fill="#22B8A0"/><rect x="60" y="148" width="210" height="6" fill="#fff"/><path d="M85 148 h180 l10 -4 h-200z" fill="#E3FBF5"/><g transform="translate(96 40)"><path d="M0 40 a30 30 0 0 1 60 0" fill="none" stroke="#17102B" stroke-width="7" stroke-linecap="round" transform="translate(24 -28) scale(.85)"/><rect x="14" y="-6" width="14" height="22" rx="6" fill="#17102B" transform="translate(4 0)"/><rect x="82" y="-6" width="14" height="22" rx="6" fill="#17102B"/></g><g transform="translate(300 86)"><rect width="46" height="82" rx="8" fill="#17102B"/><rect x="4" y="8" width="38" height="62" rx="3" fill="#fff"/><circle cx="23" cy="34" r="14" fill="#FFE3E3"/><path d="M13 44 L33 24" stroke="#E03131" stroke-width="4" stroke-linecap="round"/><path d="M17 26 a8 8 0 0 1 12 0 M15 38 h16" stroke="#E03131" stroke-width="3" fill="none"/></g><g transform="translate(46 100)"><path d="M0 50 q-8 -34 12 -40 q6 -22 22 -4 q22 -2 14 24 q4 14 -8 20z" fill="#34C38F"/><rect x="8" y="50" width="34" height="28" rx="5" fill="#FF8A5B"/></g>`],
    b5: () => ['#E8590C', '#FFD9B8', `<rect x="94" y="22" width="150" height="156" rx="10" fill="#fff"/><rect x="94" y="22" width="16" height="156" rx="6" fill="#E8590C"/><g stroke="#F2D9C4" stroke-width="3">${[48, 78, 108, 138].map(y => `<path d="M122 ${y} H230"/>`).join('')}</g><path d="M126 52 l14 14 M140 52 l-14 14" stroke="#E03131" stroke-width="5" stroke-linecap="round"/><path d="M152 59 h60" stroke="#E03131" stroke-width="3" opacity=".5"/><path d="M126 112 l9 9 l17 -19" stroke="#22B8A0" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M164 112 h50" stroke="#22B8A0" stroke-width="3" opacity=".6"/><g transform="translate(292 70)"><circle r="40" fill="#FFF6D8" stroke="#FFC53D" stroke-width="5"/><path d="M-12 14 h24 M-9 24 h18" stroke="#17102B" stroke-width="4" stroke-linecap="round"/><path d="M-14 8 q-12 -22 14 -30 q26 8 14 30z" fill="#FFC53D"/><g stroke="#FFC53D" stroke-width="4" stroke-linecap="round"><path d="M0 -56 v-10 M42 -40 l8 -6 M-42 -40 l-8 -6"/></g></g><g transform="translate(40 150) rotate(-30)"><rect width="84" height="12" rx="3" fill="#2F5BE0"/><path d="M84 0 l15 6 l-15 6z" fill="#F2D9B8"/><rect x="-14" width="14" height="12" rx="3" fill="#FF8FB1"/></g>`],
  };
  const blogArt = (id, cls = 'bc-art') => { const f = BART[id]; if (!f) return ''; const a = f(); return `<svg class="${cls}" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="bg-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient></defs><rect width="400" height="200" fill="url(#bg-${id})"/><circle cx="360" cy="20" r="70" fill="#fff" opacity=".16"/><circle cx="30" cy="190" r="60" fill="#fff" opacity=".12"/>${a[2]}</svg>`; };

  const blogPath = b => '/blog/' + [chSlug(b.title), String(b.id).replace(/^bp/, '')].filter(Boolean).join('-');
  function blogCard(b) {
    return `<article class="bc"><a class="bc-top" href="${blogPath(b)}" style="--cc:${b.color}">${b.cover ? `<img class="bc-art" src="${esc(b.cover)}" alt="" loading="lazy" style="object-fit:cover">` : blogArt(b.id)}<span>${esc(L(b.tag))}</span></a>
      <div class="bc-body"><div class="tags"><span class="tag">${esc(L(b.tag))}</span></div><small class="mute">${fdate(b.date)} · ${num(b.min)} ${t('min_read')}</small>
      <h3><a href="${blogPath(b)}">${esc(L(b.title))}</a></h3><p>${esc(L(b.ex))}</p>
      <a class="more-l" href="${blogPath(b)}">${t('read_more')}${ic('arrow')}</a></div></article>`;
  }
  function viewBlog() {
    return pagehead(t('blog_t'), t('blog_d'), `<span>/</span><span>${t('nav_blog')}</span>`) +
      sec('', '', BLOG.length ? `<div class="grid grid-b">${BLOG.map(blogCard).join('')}</div>` : `<p class="mute">${lang === 'bn' ? 'এখনও কোনো লেখা প্রকাশিত হয়নি।' : 'No posts have been published yet.'}</p>`);
  }
  function viewPost(id) {
    const b = byId(BLOG, id); if (!b) return view404();
    return `<div class="phead phead-c" style="--cc:${b.color}">${b.cover ? '' : blogArt(b.id, 'ph-art')}<div class="wrap">
      <nav class="crumbs"><a href="#home">${t('nav_home')}</a><span>/</span><a href="#blog">${t('nav_blog')}</a></nav>
      <div class="tags tags-w"><span class="tag">${esc(L(b.tag))}</span></div>
      <h1>${esc(L(b.title))}</h1><p>${b.author ? esc(b.author) : t('by_team')} · ${fdate(b.date)} · ${num(b.min)} ${t('min_read')}</p></div></div>` +
      sec('', '', `<article class="prose narrow post">${b.cover ? `<img class="bl-cover" src="${esc(b.cover)}" alt="">` : ''}${b.blocks ? b.blocks.map(k => `${k.h ? `<h2>${esc(k.h)}</h2>` : ''}${k.sub ? `<h3>${esc(k.sub)}</h3>` : ''}${k.img ? `<img class="bl-pi" src="${esc(k.img)}" alt="">` : ''}${(k.p || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}`).join('') : b.body.map(x => `<p>${esc(L(x))}</p>`).join('')}
        <div class="cta cta-s"><div><h2>${t('post_cta')}</h2></div><div class="cta-b"><a class="btn btn-w" href="#courses">${t('nav_courses')}</a></div></div></article>`) +
      sec('sec-soft', sechead(t('more_posts')), `<div class="grid grid-b">${BLOG.filter(x => x.id !== b.id).slice(0, 3).map(blogCard).join('')}</div>`);
  }

  /* ---------- checkout ---------- */
  function payNote() {
    if (payClosed()) return `<p class="paynote bad">${ic('close')}${closedMsg()}</p>`;
    if (CO.pay === 'online' && epsOn()) return `<p class="paynote ok">${ic('check')}${lang === 'bn' ? 'পেমেন্ট সম্পন্ন করতে আপনাকে EPS-এর নিরাপদ পেজে নিয়ে যাওয়া হবে।' : 'You will be taken to the secure EPS page to complete the payment.'}</p>`;
    return `<p class="paynote bad">${ic('close')}${t('ck_online_err')}</p>`;
  }

  /* ---------- EPS অনলাইন পেমেন্ট ---------- */
  const epsOn = () => !!(window.PGW && PGW.epsOn());
  /* live site + sandbox gateway: no payment of any kind is taken (nothing would be recorded or real) */
  const payClosed = () => !!(window.CHCFG && CHCFG.payBlocked);
  const closedMsg = () => (lang === 'bn' ? 'অনলাইন পেমেন্ট এখনও চালু হয়নি। চালু হলে এখানেই জানানো হবে।' : 'Online payment is not open yet. We will announce it when it is.');
  /* Who may NOT buy. The server decides this for real (api/eps/init.js reads profiles.role); this only keeps the
     button away so nobody pays for something they cannot use. '' means the account may buy.
       - an admin account: the admin portal has no "My courses", so a bought course would be nowhere
       - a teacher account: a teacher's course sales are their own earnings
       - any account that owns the course: the sale would be counted as their own earning
     While the role is still loading nothing is blocked: the server is the gate either way. */
  /* sections: a course can run in several batches. COURSES holds the course (section 1) with c.secs = every section's days, time, start and seats left */
  const secState = id => { for (const m of COURSES) { const x = (m.secs || []).find(y => y.id === id); if (x) return x; } return null; };
  const secFull = id => { const x = secState(id); return !!(x && x.full); };
  const fullMsg = () => lang === 'bn' ? 'এই সেকশনের সব সিট ভরে গেছে। অন্য সেকশন বেছে নিন।' : 'This section is full. Please choose another section.';
  const secPick = c => (CO && CO.sec && (c.secs || []).some(x => x.id === CO.sec)) ? CO.sec : c.id;
  function buyBlock(c) {
    if (c && !Array.isArray(c) && secFull(c.id)) return fullMsg();
    const A = window.CHAUTH; if (!A || !A.user || !A.roleLoaded) return '';
    if (A.role === 'affiliate') return lang === 'bn' ? 'অ্যাফিলিয়েট পার্টনার অ্যাকাউন্ট দিয়ে কোর্স কেনা যায় না। স্টুডেন্ট অ্যাকাউন্ট ব্যবহার করুন।' : 'An affiliate partner account cannot buy a course. Please use a student account.';
    if (A.role === 'professional') return lang === 'bn' ? 'প্রফেশনাল অ্যাকাউন্ট দিয়ে কোর্স কেনা যায় না। স্টুডেন্ট অ্যাকাউন্ট ব্যবহার করুন।' : 'A professional account cannot buy a course. Please use a student account.';
    if (A.role === 'admin') return lang === 'bn' ? 'অ্যাডমিন অ্যাকাউন্ট দিয়ে কোর্স কেনা যায় না। স্টুডেন্ট অ্যাকাউন্ট ব্যবহার করুন।' : 'An admin account cannot buy a course. Please use a student account.';
/* a verified mentor may buy any course but their own (checked just below and again on the server) */
    const mine = x => !!(x && x.teacher && A.user.id === x.teacher);
    if (Array.isArray(c) ? c.some(mine) : mine(c)) return lang === 'bn'
      ? (Array.isArray(c) ? 'এই বান্ডলে আপনার নিজের কোর্স আছে, তাই এটি কেনা যাবে না।' : 'এটি আপনার নিজের কোর্স, নিজের কোর্সে ভর্তি হওয়া যায় না।')
      : (Array.isArray(c) ? 'This bundle contains your own course, so you cannot buy it.' : 'This is your own course — you cannot enroll in it.');
    return '';
  }
  /* A mentor or an admin can never buy. Once the sign-in has shown who they are, they are taken straight to their own dashboard
     and told so in a box with one button back to that dashboard (the server refuses the purchase too). */
  function portalBounce() {
    const A = window.CHAUTH; if (!A || !A.user || !A.roleLoaded || A.role !== 'admin') return false;
    const adm = A.role === 'admin', dash = homeHash(), bnL = lang === 'bn';
    location.replace(dash);
    setTimeout(() => {
      openModal(`<div class="okp" role="alertdialog"><span class="done-i">${ic('close')}</span>
        <h3>${bnL ? 'আপনি এই কোর্সটি কিনতে পারবেন না' : 'You can’t purchase this course'}</h3>
        <p>${bnL ? (adm ? 'অ্যাডমিন অ্যাকাউন্ট দিয়ে কোর্স কেনা যায় না। কোর্স কিনতে স্টুডেন্ট অ্যাকাউন্ট ব্যবহার করুন।' : 'মেন্টর অ্যাকাউন্ট দিয়ে কোর্স কেনা যায় না। কোর্স কিনতে স্টুডেন্ট অ্যাকাউন্ট ব্যবহার করুন।') : (adm ? 'An admin account cannot buy a course. Please use a student account to buy.' : 'A mentor account cannot buy a course. Please use a student account to buy.')}</p>
        <div class="btns"><a class="btn btn-p" href="${dash}" data-act="close">${bnL ? (adm ? 'আপনার অ্যাডমিন ড্যাশবোর্ডে ফিরে যান' : 'আপনার মেন্টর ড্যাশবোর্ডে ফিরে যান') : (adm ? 'Back to your admin dashboard' : 'Back to your mentor dashboard')}</a></div></div>`, 'm-ok');
      const m = $('#modal'); if (m) m.dataset.keep = '1';
    }, 350);
    return true;
  }
  const buyNote = r => '<p class="paynote bad">' + ic('close') + esc(r) + '</p>';
  const PEND = 'chaatro_eps_pending';
  /* logged-in: send the Supabase access token (the server verifies it and sets orders.user_id); guests send none */
  async function epsHeaders() { const h = { 'Content-Type': 'application/json' }, tk = window.CHAUTH ? await CHAUTH.token() : null; if (tk) h.Authorization = 'Bearer ' + tk; return h; }
  window.CHEPS = { headers: epsHeaders, planM: (cid, fmt, plan) => { try { const c = byId(COURSES, cid), o = planOptions(c, fmt).find(x => x.key === plan); return o ? o.m : (plan === 'full' ? 0 : 1); } catch (e) { return plan === 'full' ? 0 : 1; } } };
  async function startEps(f) {
    const c = byId(COURSES, CO.id), k = calc(c, CO), btn = f.querySelector('button[type=submit]'), er = $('#e-pay'), oid = 'CHT-' + String(100000 + Math.floor(Math.random() * 899999));
    const nm = fv(f, 'en_name'), ph = readPhone(f, 'en_phone').value || fv(f, 'en_phone'), em = fv(f, 'en_email');
    const afterRef = Math.max(0, k.now - refCut(k.now)), wAvail = (WALLET.bal || 0) > 0 ? Math.min(WALLET.bal, Math.max(0, afterRef - 1)) : 0, wApp = CO.wallet > 0 ? wAvail : 0, payNow = Math.max(0, afterRef - wApp);
    er.textContent = ''; btn.disabled = true; const lbl = btn.innerHTML; btn.textContent = lang === 'bn' ? 'EPS-এ নেওয়া হচ্ছে…' : 'Redirecting to EPS…';
    try {
      const h = await epsHeaders();
      if (!h.Authorization) throw new Error(lang === 'bn' ? 'কোর্স কিনতে আগে লগইন করুন।' : 'Please log in to buy this course.');
      const r = await fetch('/api/eps/init', { method: 'POST', headers: h, body: JSON.stringify({ attribution: attrOf(), kind: 'course', cid: c.id, fmt: CO.fmt, plan: k.opt.key, code: couponFor(c, CO.code) ? CO.code : '', ref: CO.ref || '', wallet: wApp, orderId: oid, name: nm, phone: ph, email: em, product: L(c.title) }) });
      const d = await r.json().catch(() => ({}));
      if (!d.ok) throw new Error(d.code === 'NOT_CONFIGURED' ? (lang === 'bn' ? 'অনলাইন পেমেন্ট এখনও সম্পূর্ণ চালু হয়নি। অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।' : 'Online payment is not fully set up yet. Please try again later.') : d.code === 'ALREADY_ENROLLED' ? (lang === 'bn' ? 'আপনি এই কোর্সে আগে থেকেই এনরোল করা আছেন — একই কোর্স দুবার কেনা যায় না।' : 'You are already enrolled in this course — it cannot be bought twice.') : d.code === 'SEATS_FULL' ? t('seats_full') : d.code === 'SEATS_HELD' ? (lang === 'bn' ? 'শেষ সিটটি এখন আরেকজন স্টুডেন্টের পেমেন্টের জন্য ধরে রাখা আছে। কয়েক মিনিট পর আবার চেষ্টা করুন।' : 'The last seat is held for another student who is paying right now. Please try again in a few minutes.') : d.code === 'TIME_CONFLICT' ? (lang === 'bn' ? 'এই কোর্সের ক্লাসের সময় আপনার আগের একটি কোর্সের সাথে মিলে যাচ্ছে — একই সময়ে দুটি কোর্সে এনরোল করা যাবে না।' : (d.error || 'This clashes with a course you are already enrolled in at the same time.')) : d.code === 'PROFILE_INCOMPLETE' ? (lang === 'bn' ? 'কোর্স কেনার আগে প্রোফাইলে আপনার মোবাইল নম্বর যোগ করুন।' : 'Please add your mobile number to your profile before buying a course.') : (d.error || 'Payment could not start'));
      try { localStorage.setItem(PEND, JSON.stringify({ txn: d.txn, cid: c.id, fmt: CO.fmt, pref: CO.pref || '', amount: payNow, ref: CO.ref || '', oid, name: nm, phone: ph, email: em, at: Date.now() })); } catch (e) {}
      if (d.free) { location.hash = '#eps-return-' + d.txn; return; }   /* a 100% discount: nothing to pay, the enrollment is already recorded */
      location.href = d.redirectUrl;
    } catch (e) { er.textContent = e.message; btn.disabled = false; btn.innerHTML = lbl; }
  }
  /* validate a referral code for the signed-in buyer and store the discount for preview.
     The server (api/eps/init.js) re-checks and applies the real discount; this only shows it. */
  async function applyRef(btn) {
    const inp = $('#refcode'); if (!inp) return;
    const code = (inp.value || '').trim().toUpperCase(); CO.refInput = code;
    if (!code) { CO.ref = ''; CO.refCfg = null; CO.refErr = false; render(true); return; }
    btn.disabled = true;
    try {
      const tk = window.CHAUTH ? await CHAUTH.token() : null;
      if (!tk) { CO.ref = ''; CO.refCfg = null; CO.refErr = 'login'; render(true); return; }
      const r = await fetch('/api/me?ref=' + encodeURIComponent(code), { headers: { Authorization: 'Bearer ' + tk } });
      const d = await r.json().catch(() => ({}));
      if (d && d.ok && d.valid && d.disc && +d.disc.v > 0) { CO.ref = code; CO.refCfg = { type: d.disc.type === 'fixed' ? 'fixed' : 'pct', v: +d.disc.v }; CO.refErr = false; }
      else { CO.ref = ''; CO.refCfg = null; CO.refErr = (d && d.why === 'NOT_NEW') ? 'notnew' : (d && d.why === 'OWN_CODE') ? 'own' : true; }
    } catch (e) { CO.ref = ''; CO.refCfg = null; CO.refErr = true; }
    render(true);
  }
  /* payment methods and the EPS image: information only, nothing to select */
  /* the payment-methods strip: four equal logo tiles + a line for everything else (EPS handles them all at the next step) */
  const payBox = () => `<div class="pay-logos"><span class="pl-t">${t('ck_online')}</span>
    <div class="pl-row">${[['visa', 'Visa'], ['mastercard', 'Mastercard'], ['bkash', 'bKash'], ['nagad', 'Nagad']].map(x => `<span class="pl-tile"><picture><source srcset="img/pm-${x[0]}.webp" type="image/webp"><img src="img/pm-${x[0]}.png" alt="${x[1]}" height="24" loading="lazy"></picture></span>`).join('')}</div>
    <span class="pl-o">${t('ck_others')}</span></div>`;
  function bpayNote() {
    if (payClosed()) return `<p class="paynote bad">${ic('close')}${closedMsg()}</p>`;
    if (epsOn()) return `<p class="paynote ok">${ic('check')}${lang === 'bn' ? 'পেমেন্ট সম্পন্ন করতে আপনাকে EPS-এর নিরাপদ পেজে নিয়ে যাওয়া হবে। কোর্সগুলো “আমার কোর্স”-এ দেখতে পেমেন্টের আগে Google দিয়ে লগইন করুন।' : 'You will be taken to the secure EPS page to complete the payment. To see the courses in “My courses”, log in with Google before you pay.'}</p>`;
    return `<p class="paynote bad">${ic('close')}${t('ck_online_err')}</p>`;
  }
  async function startBundleEps(f) {
    const b = byId(BUNDLES, f.dataset.id), k = bdFinal(b), btn = f.querySelector('button[type=submit]'), er = $('#e-pay'), oid = 'CHT-' + String(100000 + Math.floor(Math.random() * 899999));
    const nm = fv(f, 'en_name'), ph = readPhone(f, 'en_phone').value || fv(f, 'en_phone'), em = fv(f, 'en_email');
    er.textContent = ''; btn.disabled = true; const lbl = btn.innerHTML; btn.textContent = lang === 'bn' ? 'EPS-এ নেওয়া হচ্ছে…' : 'Redirecting to EPS…';
    try {
      const h = await epsHeaders(), member = !!h.Authorization;
      /* the page shows a logged-in user but there is no session token: do not silently pay as a guest */
      if (!member && authUser()) throw new Error(lang === 'bn' ? 'আপনার লগইন সেশন শেষ হয়েছে। অনুগ্রহ করে আবার লগইন করুন।' : 'Your login session has expired. Please log in again.');
      const r = await fetch('/api/eps/init', { method: 'POST', headers: h, body: JSON.stringify({ attribution: attrOf(), kind: 'bundle', bid: b.id, code: k.cp ? BCO.code : '', orderId: oid, name: nm, phone: ph, email: em, product: L(b.title) }) });
      const d = await r.json().catch(() => ({}));
      if (!d.ok) throw new Error(d.code === 'NOT_CONFIGURED' ? (lang === 'bn' ? 'অনলাইন পেমেন্ট এখনও সম্পূর্ণ চালু হয়নি। অনুগ্রহ করে একটু পরে আবার চেষ্টা করুন।' : 'Online payment is not fully set up yet. Please try again later.') : (d.error || 'Payment could not start'));
      try { localStorage.setItem(PEND, JSON.stringify({ kind: 'bundle', txn: d.txn, bid: b.id, member, amount: k.final, oid, name: nm, phone: ph, email: em, at: Date.now() })); } catch (e) {}
      if (d.free) { location.hash = '#eps-return-' + d.txn; return; }   /* a 100% discount: nothing to pay, the enrollment is already recorded */
      location.href = d.redirectUrl;
    } catch (e) { er.textContent = e.message; btn.disabled = false; btn.innerHTML = lbl; }
  }
  function viewEpsRes(txn) {
    setTimeout(() => finishEps(txn), 0);
    return pagehead(lang === 'bn' ? 'পেমেন্টের ফলাফল' : 'Payment result', '', '') + sec('', '', `<div class="bt-form done-w" id="eps-res"><div class="done"><h3>${lang === 'bn' ? 'পেমেন্ট যাচাই করা হচ্ছে…' : 'Verifying your payment…'}</h3></div></div>`);
  }
  async function finishEps(txn) {
    const box = $('#eps-res'); if (!box) return;
    let pend = null; try { pend = JSON.parse(localStorage.getItem(PEND) || 'null'); } catch (e) {}
    if (!txn && pend) txn = pend.txn;
    const show = (ic0, ttl, msg, extra) => { box.innerHTML = `<div class="done"><span class="done-i">${ic(ic0)}</span><h3>${ttl}</h3><p>${msg}</p>${extra || ''}<div class="btns"><a class="btn btn-p" href="#courses">${t('nav_courses')}</a> <a class="btn btn-o" href="#home">${t('back_home')}</a></div></div>`;  if (ic0 === 'check') { const tmp = document.createElement('div'); tmp.innerHTML = msg; CHOK(tmp.textContent, { title: ttl, home: '#s-courses', homeLabel: lang === 'bn' ? 'আমার কোর্সে যান' : 'Go to my courses', only: true, keep: true, extra: extra ? '<div class="btns">' + (String(extra).replace(/^\s*<div class="btns">/, '').replace(/<\/div>\s*$/, '')) + '</div>' : '' }); if (authUser()) location.replace('#s-courses'); } };
    if (!txn) { show('close', lang === 'bn' ? 'কোনো পেমেন্ট পাওয়া যায়নি' : 'No payment found', ''); return; }
    /* the result page asks about the buyer's own payment, so it must be signed in */
    let d; try {
      const h = {}; try { const tk = window.CHAUTH && CHAUTH.token ? await CHAUTH.token() : null; if (tk) h.Authorization = 'Bearer ' + tk; } catch (e2) {}
      const r = await fetch('/api/eps/verify?txn=' + encodeURIComponent(txn), { headers: h, cache: 'no-store' }); d = await r.json();
    } catch (e) { d = { ok: false }; }
    if (!d.ok) { show('close', lang === 'bn' ? 'যাচাই করা যায়নি' : 'Could not verify', lang === 'bn' ? 'কিছুক্ষণ পর আবার চেষ্টা করুন বা সাপোর্টে যোগাযোগ করুন। লেনদেন আইডি: ' + txn : 'Try again shortly or contact support. Transaction ID: ' + txn); return; }
    if (d.status === 'SUCCESS') {
      /* the payment is confirmed by EPS on the server; the pixel hears about it once per order (remembered across refreshes) */
      try { if (window.MP) MP.purchase(txn, d.amount > 0 ? d.amount : (pend && pend.txn === txn ? pend.amount : 0), d.cid || (pend && pend.txn === txn ? (pend.cid || pend.bid) : '')); } catch (e) { /* ignore */ }
      try { localStorage.removeItem(REFKEY); } catch (e) { /* ignore */ }
      if (pend && pend.txn === txn && pend.kind === 'sub') {
        if (d.amount != null && Math.abs(d.amount - pend.amount) > 0.5) { show('close', lang === 'bn' ? 'পরিমাণ মেলেনি' : 'Amount mismatch', (lang === 'bn' ? 'সাপোর্টে যোগাযোগ করুন। লেনদেন আইডি: ' : 'Please contact support. Transaction ID: ') + txn); return; }
        if (!pend.done) { try { const l = JSON.parse(localStorage.getItem('chaatro_eps_paid') || '[]'); if (!l.some(x => x.txn === txn)) l.push({ txn, cid: pend.cid, amount: pend.amount, date: new Date().toISOString().slice(0, 10) }); localStorage.setItem('chaatro_eps_paid', JSON.stringify(l)); pend.done = true; localStorage.setItem(PEND, JSON.stringify(pend)); } catch (e) {} }
        show('check', lang === 'bn' ? 'পেমেন্ট সফল হয়েছে' : 'Payment successful', (lang === 'bn' ? 'আপনার সাবস্ক্রিপশন পরিশোধ হয়েছে, ক্লাস চালু থাকবে। লেনদেন আইডি: ' : 'Your subscription is paid and classes stay active. Transaction ID: ') + txn, `<div class="btns"><a class="btn btn-p" href="#s-pay">${lang === 'bn' ? 'পেমেন্ট ইতিহাস দেখুন' : 'View payment history'}</a></div>`);
        return;
      }
      if (pend && pend.txn === txn && pend.kind === 'p2p') {
        show('check', lang === 'bn' ? 'পেমেন্ট সফল হয়েছে' : 'Payment successful', (lang === 'bn' ? 'P2P সেবা এখন বন্ধ আছে। সাপোর্টে যোগাযোগ করুন। লেনদেন আইডি: ' : 'P2P is closed at the moment. Please contact support. Transaction ID: ') + txn);
        return;
      }
      if (pend && pend.txn === txn && pend.kind === 'bundle') {
        if (d.amount != null && Math.abs(d.amount - pend.amount) > 0.5) { show('close', lang === 'bn' ? 'পরিমাণ মেলেনি' : 'Amount mismatch', (lang === 'bn' ? 'সাপোর্টে যোগাযোগ করুন। লেনদেন আইডি: ' : 'Please contact support. Transaction ID: ') + txn); return; }
        const b = byId(BUNDLES, pend.bid);
        if (b) LASTRC = { heading: t('rc_title'), no: pend.oid, date: new Date().toISOString().slice(0, 10), lines: [[t('f_name'), pend.name], [t('f_phone'), pend.phone], [t('f_email'), pend.email]].filter(x => x[1]).concat([[t('bd_tag'), L(b.title)]], bundleCourses(b).map(x => [t('nav_courses'), L(x.title)]), [[t('rc_method'), 'EPS'], ['EPS Transaction ID', txn]]), amount: money(pend.amount), status: lang === 'bn' ? 'পরিশোধিত' : 'Paid', note: t('rc_note') };
        const msg = pend.member ? (lang === 'bn' ? 'ধন্যবাদ! বান্ডেলের কোর্সগুলো “আমার কোর্স”-এ যুক্ত হয়েছে। লেনদেন আইডি: ' : 'Thank you! The bundle courses are now in “My courses”. Transaction ID: ') : (lang === 'bn' ? 'ধন্যবাদ! আপনি লগইন ছাড়া পেমেন্ট করেছেন, তাই কোর্সগুলো “আমার কোর্স”-এ নিজে থেকে দেখাবে না। লেনদেন আইডি রেখে সাপোর্টে যোগাযোগ করুন: ' : 'Thank you! You paid without logging in, so the courses will not appear in “My courses” automatically. Keep this transaction ID and contact support: ');
        const btns = (pend.member ? `<a class="btn btn-p" href="#s-courses">${lang === 'bn' ? 'আমার কোর্স দেখুন' : 'View my courses'}</a> ` : '') + (b ? `<button type="button" class="btn btn-o" data-act="receipt">${ic('download')} ${t('rc_btn')}</button>` : '');
        show('check', lang === 'bn' ? 'পেমেন্ট সফল হয়েছে' : 'Payment successful', msg + txn, `<div class="btns">${btns}</div>`);
        return;
      }
      const c = pend && pend.txn === txn ? byId(COURSES, pend.cid) : null;
      if (pend && pend.txn === txn && !pend.done && c) {
        if (d.amount != null && Math.abs(d.amount - pend.amount) > 0.5) { show('close', lang === 'bn' ? 'পরিমাণ মেলেনি' : 'Amount mismatch', (lang === 'bn' ? 'সাপোর্টে যোগাযোগ করুন। লেনদেন আইডি: ' : 'Please contact support. Transaction ID: ') + txn); return; }
        if (!c.formats.includes('one')) c.seats = Math.max(0, c.seats - 1);
        pend.done = true; try { localStorage.setItem(PEND, JSON.stringify(pend)); } catch (e) {}
        LASTRC = { heading: t('rc_title'), no: pend.oid, date: new Date().toISOString().slice(0, 10), lines: [[t('f_name'), pend.name], [t('f_phone'), pend.phone], [t('f_email'), pend.email]].filter(x => x[1]).concat([[t('nav_courses'), L(c.title)], [t('rc_teacher'), L(teacherOf(c).n)], [t('rc_method'), 'EPS'], ['EPS Transaction ID', txn]]), amount: money(pend.amount), status: lang === 'bn' ? 'পরিশোধিত' : 'Paid', note: t('rc_note') };
      }
      show('check', lang === 'bn' ? 'পেমেন্ট সফল হয়েছে' : 'Payment successful', (lang === 'bn' ? 'ধন্যবাদ! আপনার এনরোলমেন্ট নিশ্চিত হয়েছে। লেনদেন আইডি: ' : 'Thank you! Your enrollment is confirmed. Transaction ID: ') + txn, LASTRC && pend && pend.txn === txn ? `<div class="btns"><button type="button" class="btn btn-p" data-act="receipt">${ic('download')} ${t('rc_btn')}</button></div>` : '');
    } else if (d.status === 'CANCEL') show('close', lang === 'bn' ? 'পেমেন্ট বাতিল করা হয়েছে' : 'Payment cancelled', lang === 'bn' ? 'আপনার কোনো টাকা কাটা হয়নি।' : 'You have not been charged.');
    else if (d.status === 'PENDING') show('clock', lang === 'bn' ? 'পেমেন্ট প্রক্রিয়াধীন' : 'Payment pending', (lang === 'bn' ? 'কিছুক্ষণ পর আবার দেখুন। লেনদেন আইডি: ' : 'Please check again shortly. Transaction ID: ') + txn);
    else show('close', lang === 'bn' ? 'পেমেন্ট ব্যর্থ হয়েছে' : 'Payment failed', lang === 'bn' ? 'অনুগ্রহ করে আবার চেষ্টা করুন।' : 'Please try again.');
  }
  /* A purchase requires a login: the course is linked to the account and the e-mail is taken from it. Shown in place
     of the checkout form when the visitor is signed out; the server (api/eps/init.js) enforces it too. */
  const buyGate = () => `<div class="bt-form"><div class="done-w"><div class="done"><span class="done-i">${ic('shield')}</span>
    <h3>${lang === 'bn' ? 'কেনার আগে লগইন করুন' : 'Please log in to buy'}</h3>
    <p>${lang === 'bn' ? 'কোর্স কিনতে হলে আগে আপনার Google অ্যাকাউন্ট দিয়ে লগইন করুন। তাহলে কোর্সটি আপনার অ্যাকাউন্টে যুক্ত হবে ও “আমার কোর্স”-এ দেখা যাবে, আর আপনার ইমেইল স্বয়ংক্রিয়ভাবে নেওয়া হবে।' : 'To buy, log in with your Google account first. The course is then linked to your account and shown in “My courses”, and your e-mail is taken from it automatically.'}</p>
    <div class="btns"><button class="btn btn-p btn-lg" type="button" data-google>${gIcon}${lang === 'bn' ? 'Google দিয়ে লগইন করুন' : 'Log in with Google'}</button></div>
    <p class="mute sm">${lang === 'bn' ? 'লগইনের পর আবার এখানে ফিরে এসে কিনুন।' : 'After logging in, come back here to buy.'}</p>
  </div></div></div>`;
  /* shown in place of the payment form when this account may not buy (admin, teacher, or their own course) */
  const blockGate = r => `<div class="bt-form"><div class="done-w"><div class="done"><span class="done-i">${ic('close')}</span>
    <h3>${r === fullMsg() ? (lang === 'bn' ? 'এই সেকশন ভর্তি শেষ' : 'This section is full') : lang === 'bn' ? 'এই অ্যাকাউন্ট দিয়ে কেনা যাবে না' : 'This account cannot buy'}</h3>
    <p>${esc(r)}</p>
    <div class="btns"><a class="btn btn-o btn-lg" href="#courses">${lang === 'bn' ? 'কোর্স দেখুন' : 'Browse courses'}</a></div>
  </div></div></div>`;
  /* e-mail field: for a signed-in buyer it is their account e-mail, read-only (auto-taken); otherwise the normal input */
  const emailFld = () => { const u = authUser(); return u
    ? `<div class="fld"><label for="en_email">${t('f_email')}</label><input id="en_email" name="en_email" type="email" value="${esc(u.email || '')}" readonly aria-describedby="e-en_email"><small class="hint">${lang === 'bn' ? 'আপনার লগইন করা অ্যাকাউন্ট থেকে' : 'From your signed-in account'}</small><small class="err" id="e-en_email" role="alert"></small></div>`
    : fld({ name: 'en_email', label: t('f_email'), type: 'email', auto: 'email' }); };

  function viewCheckout(id) {
    if (portalBounce()) return '';
    const c = byId(COURSES, id); if (!c || c.off || !progOn(c.program)) return view404();
    if (!CO || CO.id !== c.id) CO = { id: c.id, fmt: c.formats[0], plan: 'x', code: '', input: '', err: false, ref: '', refInput: storedRef(), refCfg: null, refErr: false, wallet: 0 };
    if (!CO.refInput && !CO.ref) CO.refInput = storedRef();
    if (authUser() && CO.refInput && !CO.ref && !CO.refErr && !CO.autoRef) { CO.autoRef = true; setTimeout(() => { const b = $('[data-act=refapply]'); if (b && $('#refcode')) applyRef(b); }, 0); }
    CO.pay = 'online'; /* online payment only; there is no cash option */
    const k = calc(c, CO), tc = teacherOf(c), rc = refCut(k.now);
    const afterRef = Math.max(0, k.now - rc);
    try { if (window.MP) MP.once('ic:' + c.id, 'InitiateCheckout', { content_name: (c.title && c.title.en) || L(c.title), content_ids: [c.id], content_type: 'product', num_items: 1, value: afterRef, currency: 'BDT' }); } catch (e) { /* ignore */ }
    if (authUser() && WALLET.bal === null) setTimeout(loadWallet, 0);
    const wbal = WALLET.bal || 0, wAvail = wbal > 0 ? Math.min(wbal, Math.max(0, afterRef - 1)) : 0, wApp = CO.wallet > 0 ? wAvail : 0, payNow = Math.max(0, afterRef - wApp);
    return pagehead(t('ck_t'), t(c.free ? 'ck_d_free' : 'ck_d'), `<span>/</span><a href="${chCoursePath(c)}">${esc(L(c.title))}</a><span>/</span><span>${t('ck_t')}</span>`) +
      sec('', '', `<div class="ck-wrap" id="ck-wrap">
      ${authUser() && !buyBlock(c) ? `<form class="bt-form ck-form" data-form="checkout" novalidate>
        <div class="ck-d"><h3 class="fs-t">${t('ck_details')}</h3>
        <p class="soft ck-fill">${t('ck_fill')}</p>
        <div class="row">${fld({ name: 'en_name', label: t('f_name'), req: true, auto: 'name' })}${phoneFld({ name: 'en_phone', label: t('f_phone'), req: true })}</div>
        ${emailFld()}
        </div>
        <div class="ck-r">${c.free ? `<h3 class="fs-t">${t('free_course')}</h3><p class="soft">${t('free_note')}</p><small class="err" id="e-pay" role="alert"></small>${termsBox()}<button class="btn btn-p btn-lg btn-block" type="submit">${t('enroll_free')}${ic('arrow')}</button>` : `<h3 class="fs-t">${lang === 'bn' ? 'পেমেন্ট সামারি' : 'Payment summary'}</h3>
        <div class="coupon"><label for="refcode">${t('f_ref')}</label>
          <div class="cp-row"><input id="refcode" name="en_ref" type="text" value="${esc(CO.refInput || '')}" placeholder="CHT-XXXXX" autocomplete="off" autocapitalize="characters"><button type="button" class="btn btn-o" data-act="refapply">${t('apply')}</button></div>
          <small class="${CO.refCfg ? 'okm' : CO.refErr ? 'err' : 'hint'}" role="status">${CO.refCfg ? t('ref_ok') : CO.refErr === 'login' ? t('ref_login') : CO.refErr === 'notnew' ? (lang === 'bn' ? 'রেফারেল ছাড় শুধু প্রথম কোর্স কেনার সময় পাওয়া যায়।' : 'The referral discount is only for your first course.') : CO.refErr === 'own' ? (lang === 'bn' ? 'নিজের কোড নিজে ব্যবহার করা যায় না।' : 'You cannot use your own code.') : CO.refErr ? t('ref_bad') : t('ref_hint')}</small></div>
        <div class="coupon"><label for="cpn">${t('co_coupon')}</label>
          <div class="cp-row"><input id="cpn" type="text" value="${esc(CO.input || '')}" placeholder="" autocomplete="off" autocapitalize="characters"><button type="button" class="btn btn-o" data-act="apply">${t('apply')}</button></div>
          <small class="${CO.code ? 'okm' : CO.err ? 'err' : 'hint'}" role="status">${CO.code ? '✓ ' + t('co_coupon') : CO.err ? t('cp_bad') : t('cp_hint')}</small></div>
        ${wbal > 0 ? `<label class="wallet-opt"><input type="checkbox" data-act="wallet" ${wApp > 0 ? 'checked' : ''}><span>${t('wallet_use')} <b>${money(wbal)}</b>${wAvail < wbal ? ` <small class="mute">${lang === 'bn' ? '(এই কোর্সে সর্বোচ্চ ' + money(wAvail) + ')' : '(up to ' + money(wAvail) + ' here)'}</small>` : ''}</span></label>` : ''}
        ${payBox()}
        <small class="err" id="e-pay" role="alert"></small>
        ${termsBox()}
        <button class="btn btn-p btn-lg btn-block" type="submit">${lang === 'bn' ? 'এখনই পেমেন্ট করুন' : 'Pay Now'} · ${money(payNow)}${ic('arrow')}</button>
        <div id="pay-note" aria-live="polite">${payNote()}</div>`}
        </div>
      </form>` : ''}${authUser() && buyBlock(c) ? blockGate(buyBlock(c)) : !authUser() ? buyGate() : ''}
      <aside class="checkout"><h3>${t('ck_summary')}</h3>
        <div class="cc-top ck-thumb${c.thumb ? ' has-thumb' : ''}" style="--cc:${progColor(c.program)}">${ckImg(c)}<span class="cc-shade"></span><span class="cc-code">${esc(progOf(c).code)}</span><span class="cc-emb">${subjArt(c.subject)}</span></div>
        <div class="ck-c" style="--cc:${progColor(c.program)}"><span><b>${esc(L(c.title))}${c.parent ? ` · ${lang === 'bn' ? 'সেকশন' : 'Section'} ${num(c.secNo)}` : ''}</b><small>${avatar(tc, 20)} ${esc(L(tc.n))}${instOf(tc) ? ' · ' + esc(instOf(tc)) : ''}</small></span></div>
        <ul class="ck-l"><li><span>${t('co_fmt')}</span><b>${esc(ctName(CO.fmt))}</b></li>${c.free ? '' : `<li><span>${t('co_plan')}</span><b>${planLabel(k.opt)}</b></li>`}<li><span>${t('starts')}</span><b>${fdate(c.start)}</b></li>${CO.fmt === 'one' ? `<li><span>${t('pref_time')}</span><b>${esc(CO.pref || t('pref_none'))}</b></li>` : `<li><span>${t('batch_l')}</span><b>${t('batch_v')}</b></li>`}</ul>
        ${c.free ? `<dl class="sum"><div class="tot"><dt>${t('sum_total')}</dt><dd>${t('free_c')}</dd></div></dl>` : `<dl class="sum"><div><dt>${t('sum_price')}</dt><dd>${money(k.disc)}</dd></div>${k.cut ? `<div class="ok"><dt>${t('sum_cp')}</dt><dd>− ${money(k.cut)}</dd></div>` : ''}<div class="tot"><dt>${t('sum_total')}</dt><dd>${money(k.total)}</dd></div>${rc ? `<div class="ok"><dt>${t('sum_ref')}</dt><dd>− ${money(rc)}</dd></div>` : ''}${wApp ? `<div class="ok"><dt>${t('sum_wallet')}</dt><dd>− ${money(wApp)}</dd></div>` : ''}<div class="now"><dt>${k.one ? t('sum_now') : t('sum_first')}</dt><dd>${money(payNow)}</dd></div></dl>`}
        <a class="btn btn-o btn-block" href="${chCoursePath(c)}">${t('ck_change')}</a>
        <p class="co-note">${ic('video')}${t('co_note')}</p></aside></div>`);
  }

  /* ---------- static pages ---------- */
  function viewHow() {
    const stu = [1, 2, 3, 4, 5].map(i => `<li><span class="sn">${num(i)}</span><b>${t('hw_s' + i + 't')}</b><p>${t('hw_s' + i + 'd')}</p></li>`).join('');
    return pagehead(t('nav_how'), t('hw_d'), `<span>/</span><span>${t('nav_how')}</span>`) +
      sec('', sechead(t('hw_student')), `<ol class="steps">${stu}</ol>`) +
      sec('sec-soft', sechead(t('hw_class')), `<div class="info info-4"><div>${ic('calendar')}<span><small>1</small><b>${t('hw_c1')}</b></span></div><div>${ic('video')}<span><small>2</small><b>${t('hw_c2')}</b></span></div><div>${ic('chat')}<span><small>3</small><b>${t('hw_c3')}</b></span></div><div>${ic('clock')}<span><small>4</small><b>${t('hw_c4')}</b></span></div></div>`) +
      sec('', sechead(t('fmt_t'), t('fmt_d')), `<div class="tbl-w"><table class="tbl"><thead><tr><th></th><th>${t('one_fmt')}</th><th>${t('group_fmt')}</th></tr></thead><tbody>
        <tr><th>${t('cmp_size')}</th><td>${num(1)}</td><td>${num(7)}</td></tr><tr><th>${t('cmp_cost')}</th><td>${t('cmp_high')}</td><td>${t('cmp_low')}</td></tr>
        <tr><th>${t('cmp_focus')}</th><td>${t('cmp_full')}</td><td>${t('cmp_share')}</td></tr><tr><th>${t('cmp_chat')}</th><td>${t('cmp_chat1')}</td><td>${t('cmp_chatg')}</td></tr>
        <tr><th>${t('cmp_rec')}</th><td colspan="2" class="c">${t('cmp_rec_v')}</td></tr></tbody></table></div>`);
  }

  function viewAbout() {
    return pagehead(t('nav_about'), t('ab_d'), `<span>/</span><span>${t('nav_about')}</span>`) +
      sec('', '', `<div class="two"><div class="prose"><h2>${t('ab_t1')}</h2><p>${t('ab_p1')}</p><h2>${t('ab_t2')}</h2><p>${t('ab_p2')}</p></div>
      <div class="info info-1"><div>${ic('pin')}<span><small>${t('ab_k1')}</small><b>${t('ab_v1')}</b></span></div><div>${ic('award')}<span><small>${t('ab_k2')}</small><b>${t('ab_v2')}</b></span></div><div>${ic('users')}<span><small>${t('ab_k3')}</small><b>${t('ab_v3')}</b></span></div><div>${ic('video')}<span><small>${t('ab_k4')}</small><b>${t('ab_v4')}</b></span></div></div></div>`) +
      sec('sec-soft', sechead(t('ab_t3')), `<div class="grid grid-3">${[1, 2, 3].map(i => `<div class="vcard"><h3>${t('ab_w' + i + 't')}</h3><p>${t('ab_w' + i + 'd')}</p></div>`).join('')}</div>`);
  }

  /* Cadet College admission landing page: the same words as the search-engine version (server/pages.js), both made by js/cadet-page.js from
     the admin's "Cadet page" settings. The search-engine page leaves its copy of the settings in <script id="cadet-data">; it is used until the
     website's own settings have loaded, so the words do not flash from the saved text to the built-in text. */
  const CADET_BOOT = (() => { try { const e = document.getElementById('cadet-data'); return e ? JSON.parse(e.textContent) : null; } catch (e) { return null; } })();
  const cadetData = () => {
    const rec = SITE.noStore ? SITE.data.cadet : (CADET_BOOT || SITE.data.cadet);
    return CHCADET.resolve(rec, lang, new Proxy({}, { get: (_, k) => t(k) }));
  };
  function viewCadet() {
    const R = cadetData(), K = CHCADET;
    return pagehead(esc(R.h1), esc(R.lead), `<span>/</span><span>${esc(R.h1)}</span>`) +
      sec('', '', `<div class="prose cd-main">${K.heroHtml(R)}${K.factsHtml(R, lang)}${K.sectionsHtml(R)}</div>`) +
      sec('sec-soft', sechead(lang === 'bn' ? 'সাধারণ প্রশ্নোত্তর' : 'Frequently asked questions'), `<div class="acc acc-w">${R.faq.map((f, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(f.q)}</summary>${K.rich(f.a)}</details>`).join('')}</div>
      <div class="cta cta-s"><div><h2>${t('cd_cta_t')}</h2><p>${t('cd_cta_d')}</p></div><div class="cta-b"><a class="btn btn-w" href="/courses">${t('cd_btn1')}</a><a class="btn btn-w" href="/contact">${t('cd_btn2')}</a></div></div>`);
  }

  function viewFaq() {
    return pagehead(t('nav_faq'), t('faq_d'), `<span>/</span><span>${t('nav_faq')}</span>`) +
      sec('', '', `<div class="acc acc-w">${FAQS.map((f, i) => `<details ${i === 0 ? 'open' : ''}><summary>${esc(L(f.q))}</summary><p>${esc(L(f.a))}</p></details>`).join('')}</div>
      <div class="cta cta-s"><div><h2>${t('faq_more')}</h2><p>${t('faq_more_d')}</p></div><div class="cta-b"><a class="btn btn-w" href="/contact">${t('nav_contact')}</a></div></div>`);
  }

  function viewContact() {
    return pagehead(t('nav_contact'), t('ct_d'), `<span>/</span><span>${t('nav_contact')}</span>`) +
      sec('', '', `<div class="two"><div class="bt-form" id="ct-wrap"><form data-form="contact" novalidate>${HP}
        ${fld({ name: 'c_name', label: t('f_name'), req: true, auto: 'name' })}
        ${phoneFld({ name: 'c_phone', label: t('f_phone'), req: true })}
        ${fld({ name: 'c_email', label: t('f_email') + (lang === 'bn' ? ' (ঐচ্ছিক)' : ' (optional)'), type: 'email', auto: 'email' })}
        ${selFld({ name: 'c_topic', label: t('ct_topic'), opts: [['s', t('ct_t1')], ['t', t('ct_t2')], ['p', t('ct_t3')], ['o', t('ct_t4')]] })}
        ${areaFld({ name: 'c_msg', label: t('ct_msg'), req: true, rows: 5 })}
        <button class="btn btn-p btn-lg btn-block" type="submit">${t('ct_send')}</button></form></div>
        <div class="info info-1"><div>${ic('mail')}<span><small>${t('ct_email')}</small><b><a href="mailto:hello@chaatro.com">hello@chaatro.com</a></b></span></div>
          <div>${ic('phone')}<span><small>${t('f_phone')}</small><b><a href="tel:${esc(String(t('ft_phone')).replace(/[^0-9+]/g, ''))}">${esc(t('ft_phone'))}</a></b></span></div>
          <div>${ic('pin')}<span><small>${esc(t('ft_addr_t'))}</small><b>${esc(t('ft_addr'))}</b></span></div>
      </div></div>`);
  }

  function viewAuth(mode) {
    const su = mode === 'signup';
    return `<section class="auth"><div class="wrap auth-in">
      <div class="auth-side"><h1>${su ? t('su_t') : t('li_t')}</h1><p>${su ? t('su_d') : t('li_d')}</p>
        <ul class="outs">${[1, 2, 3].map(i => `<li>${ic('check')}${t('au_p' + i)}</li>`).join('')}</ul></div>
      <div class="auth-card"><div class="seg" role="tablist"><a href="#login" role="tab" aria-selected="${!su}">${t('login')}</a><a href="#signup" role="tab" aria-selected="${su}">${t('signup')}</a></div>
        <div class="auth-g">
          <button class="btn btn-p btn-lg btn-block" type="button" data-google${su ? " data-google-new" : ""}>${gIcon}${lang === 'bn' ? 'Google দিয়ে ' + (su ? 'সাইন আপ' : 'লগইন') + ' করুন' : (su ? 'Sign up' : 'Log in') + ' with Google'}</button>
          <p class="mute sm center">${lang === 'bn' ? 'এখন শুধু Google অ্যাকাউন্ট দিয়ে লগইন করা যায়।' : 'Sign-in is currently available with your Google account only.'}</p>
          <p class="mute sm center">${su ? `${t('have_acc')} <a href="#login">${t('login')}</a>` : `${t('no_acc')} <a href="#signup">${t('signup')}</a>`}</p>
          <p class="mute sm center">${t('teacher_q')} <a href="#become-teacher">${t('nav_become')}</a></p>
        </div>
      </div></div></section>`;
  }

  const POL = slug => (window.POLICIES || {})[slug];
  const polTitle = slug => { const p = POL(slug); return p ? L(p.title) : ''; };
  const polOrder = () => window.POLICY_ORDER || Object.keys(window.POLICIES || {});
  const termsBox = () => `<label class="ck-terms"><input type="checkbox" id="ck_terms" name="ck_terms"><span>${lang === 'bn' ? 'আমি ছাত্র.com-এর সব' : 'I agree to all the'} <a href="#policy-terms" data-act="terms">${lang === 'bn' ? 'শর্তাবলি' : 'Terms and Conditions'}</a>${lang === 'bn' ? ' মেনে নিচ্ছি' : ' of ছাত্র.com'}</span></label>`;
  function openTerms() {
    const p = POL('terms'); if (!p) return;
    const bn = lang === 'bn';
    openModal(`<button class="m-x" data-act="close" aria-label="${t('close')}">${ic('close')}</button>
      <h3 class="tm-h">${esc(L(p.title))}</h3>
      <div class="tm-body" id="tm-body"><p class="soft">${esc(L(p.intro))}</p><ol class="pol-list">${(p.points || []).map(pt => `<li>${esc(L(pt))}</li>`).join('')}</ol></div>
      <p class="tm-hint" id="tm-hint">${bn ? 'নিচ পর্যন্ত স্ক্রল করলে সম্মতি দেওয়া যাবে' : 'Scroll to the bottom to agree'}</p>
      <button type="button" class="btn btn-p btn-block" id="tm-ok" data-act="termsok" disabled>${ic('check')} ${bn ? 'আমি সম্মত' : 'I agree'}</button>`, 'tm-box');
    const b = $('#tm-body'), ok = $('#tm-ok'), h = $('#tm-hint');
    const chk = () => { if (b.scrollTop + b.clientHeight >= b.scrollHeight - 6) { ok.disabled = false; if (h) h.hidden = true; } };
    b.addEventListener('scroll', chk); setTimeout(chk, 50);
  }
  function viewPolicy(slug) {
    const p = POL(slug); if (!p) return view404();
    const x = (b, e) => lang === 'bn' ? b : e;
    const audTxt = p.aud === 'student' ? x('স্টুডেন্টদের জন্য', 'For students') : p.aud === 'teacher' ? x('মেন্টরদের জন্য', 'For mentors') : x('স্টুডেন্ট ও মেন্টর', 'Students & mentors');
    const links = polOrder().map(s => `<a href="/policies/${s}"${s === slug ? ' class="on"' : ''}>${esc(polTitle(s))}</a>`).join('');
    return pagehead(L(p.title), audTxt, `<span>/</span><span>${esc(L(p.title))}</span>`) +
      sec('', '', `<div class="prose narrow"><p class="soft">${esc(L(p.intro))}</p><ol class="pol-list">${(p.points || []).map(pt => `<li>${esc(L(pt))}</li>`).join('')}</ol>
      <p class="soft">${x('কিছু জানার থাকলে', 'Questions?')} <a href="/faq">${t('nav_faq')}</a> ${x('দেখুন বা', 'or')} <a href="/contact">${t('nav_contact')}</a>।</p>
      <div class="pol-g">${links}</div></div>`);
  }

  /* ---------- ইনস্টিটিউশন অনবোর্ডিং (পাবলিক) ---------- */
  function viewInstOnboard() {
    const bn = lang === 'bn', x = (b, e) => bn ? b : e;
    const types = [['school', x('স্কুল', 'School')], ['college', x('কলেজ', 'College')], ['university', x('বিশ্ববিদ্যালয়', 'University')], ['coaching', x('কোচিং সেন্টার', 'Coaching centre')], ['madrasa', x('মাদ্রাসা', 'Madrasa')], ['other', x('অন্যান্য', 'Other')]];
    return pagehead(x('ইনস্টিটিউশন হিসেবে অনবোর্ড হন', 'Onboard as an institution'), x('আপনার স্কুল, কলেজ বা কোচিংয়ের স্টুডেন্টদের জন্য ছাত্র.com-এর কোর্স সাবস্ক্রিপশন নিন।', 'Give your students access to Chaatro.com courses through an institutional subscription.'), `<span>/</span><span>${x('ইনস্টিটিউশন', 'Institution')}</span>`) +
      sec('', '', `<div class="two"><div class="bt-form" id="inst-wrap"><form data-form="institution" novalidate>${HP}
        ${fld({ name: 'i_name', label: x('ইনস্টিটিউশনের নাম', 'Institution name'), req: true })}
        ${selFld({ name: 'i_type', label: x('ধরন', 'Type'), opts: types, half: true })}${fld({ name: 'i_est', label: x('আনুমানিক স্টুডেন্ট সংখ্যা', 'Approx. number of students'), type: 'number', half: true })}
        ${fld({ name: 'i_address', label: x('ঠিকানা', 'Address'), req: true })}
        ${fld({ name: 'i_contact', label: x('যোগাযোগকারী ব্যক্তির নাম', 'Contact person'), req: true, half: true, auto: 'name' })}${fld({ name: 'i_desig', label: x('পদবি', 'Designation'), half: true })}
        ${phoneFld({ name: 'i_phone', label: x('ফোন', 'Phone'), req: true, half: true })}${fld({ name: 'i_email', label: x('ইমেইল', 'Email'), req: true, type: 'email', half: true, auto: 'email' })}
        <div class="fld"><label for="i_logo">${x('ইনস্টিটিউশনের লোগো', 'Institution logo')}</label><input id="i_logo" name="i_logo" type="file" accept="image/*"><small class="hint">PNG / JPG</small></div>
        ${areaFld({ name: 'i_msg', label: x('আপনাদের চাহিদা (ঐচ্ছিক)', 'Your requirements (optional)'), rows: 4 })}
        <button class="btn btn-p btn-lg btn-block" type="submit">${x('আবেদন জমা দিন', 'Submit application')}</button></form></div>
        <div class="info info-1"><div>${ic('check')}<span><b>${x('কীভাবে কাজ করে', 'How it works')}</b><em class="mute sm">${x('১) আবেদন করুন। ২) আমরা যাচাই করে অনুমোদন দিই। ৩) আপনাদের সিট সংখ্যা ও কোর্স ঠিক করা হয়। ৪) আইডি-পাসওয়ার্ডসহ PDF ও ইনস্টিটিউশন ড্যাশবোর্ড পান। ৫) স্টুডেন্টদের ইমেইল/ফোন দিয়ে কোর্সে এনরোল করান।', '1) Apply. 2) We review and approve. 3) We set your seats and courses. 4) You get a PDF with your ID/password and an institution dashboard. 5) Enroll students by email/phone.')}</em></span></div></div></div>`);
  }
  async function instSubmit(form) {
    const bn = lang === 'bn', v = n => (form.elements[n] ? form.elements[n].value.trim() : ''), errs = {};
    if (v('i_name').length < 3) errs.i_name = t('e_req');
    if (!v('i_address')) errs.i_address = t('e_req');
    if (!v('i_contact')) errs.i_contact = t('e_req');
    if (!readPhone(form, 'i_phone').ok) errs.i_phone = t('e_phone');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('i_email'))) errs.i_email = t('e_email');
    showErrors(form, errs); if (Object.keys(errs).length) return;
    const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
    const lf = form.elements.i_logo && form.elements.i_logo.files[0];
    if (lf && (!/\.(jpe?g|png)$/i.test(lf.name) || lf.size > 5 * 1048576)) { btn.disabled = false; showErrors(form, {}); alert(bn ? 'লোগো PNG/JPG হতে হবে, সর্বোচ্চ ৫ MB।' : 'Logo must be PNG/JPG, max 5 MB.'); return; }
    const sent = await sendForm('institution', { name: v('i_name'), type: v('i_type'), est: v('i_est'), address: v('i_address'), contact: v('i_contact'), desig: v('i_desig'), phone: readPhone(form, 'i_phone').value || v('i_phone'), email: v('i_email'), msg: v('i_msg'), website: v('website') }, lf ? [{ key: 'logo', file: lf }] : []);
    if (!sent.ok) { btn.disabled = false; alert(sent.msg); return; }
    const rec = { id: sent.ref, name: v('i_name') };
    CHOK(bn ? 'আপনার আবেদন সফলভাবে গ্রহণ করা হয়েছে।' : 'Your application has been successfully received.', { title: bn ? 'আবেদন জমা হয়েছে' : 'Application submitted' });
    $('#inst-wrap').innerHTML = `<div class="done"><span class="done-i">${ic('check')}</span><h3>${bn ? 'আবেদন জমা হয়েছে' : 'Application submitted'}</h3><p>${bn ? 'আমাদের টিম যাচাই করে আপনাদের সঙ্গে যোগাযোগ করবে।' : 'Our team will review it and contact you.'}</p>
      <dl class="sum"><div><dt>${bn ? 'আবেদন আইডি' : 'Application ID'}</dt><dd>${esc(rec.id)}</dd></div><div><dt>${bn ? 'ইনস্টিটিউশন' : 'Institution'}</dt><dd>${esc(rec.name)}</dd></div><div class="now"><dt>${t('status')}</dt><dd>${t('pending_v')}</dd></div></dl><a class="btn btn-o" href="#home">${t('back_home')}</a></div>`;
    window.scrollTo(0, 0);
  }

  function viewAuthCb() { return pagehead(lang === 'bn' ? 'লগইন হচ্ছে…' : 'Signing you in…', '', '') + sec('', '', `<div class="bt-form done-w"><div class="done"><h3>${lang === 'bn' ? 'অনুগ্রহ করে অপেক্ষা করুন…' : 'Please wait…'}</h3></div></div>`); }
  function view404() {
    return `<section class="sec"><div class="wrap center"><h1>${t('nf_t')}</h1><p class="mute">${t('nf_d')}</p><a class="btn btn-p" href="#home">${t('back_home')}</a></div></section>`;
  }

  /* ---------- router / render ---------- */
  /* a shared referral link (https://chaatro.com/?ref=CHT-XXXXX, or the older #courses?ref=...) saves its code for 30 days and then
     shows a normal page; the checkout fills the code in. Without this the old link opened "page not found". */
  const REFKEY = 'chaatro_ref';
  const storedRef = () => { try { const o = JSON.parse(localStorage.getItem(REFKEY) || 'null'); return o && /^CHT-[A-Z0-9]{5}$/.test(o.code) && Date.now() - o.at < 30 * 864e5 ? o.code : ''; } catch (e) { return ''; } };
  (function captureRef() {
    try {
      const re = /[?&]ref=([A-Za-z0-9-]{3,20})/, m = re.exec(location.search) || re.exec(location.hash);
      if (!m) return;
      const code = m[1].toUpperCase();
      if (/^CHT-[A-Z0-9]{5}$/.test(code)) localStorage.setItem(REFKEY, JSON.stringify({ code, at: Date.now() }));
      const hash = (location.hash || '').replace(/\?ref=[^&#]*/i, '');
      history.replaceState(null, '', location.pathname + (hash && hash !== '#' ? hash : (location.pathname === '/' ? '#courses' : '')));
    } catch (e) { /* ignore */ }
  })();
  /* clean addresses for the pages search engines index: /about /faq /contact /how-it-works /policies/<name>. A #-address, when there is one, still wins, so every old link keeps working. */
  const PATHPAGES = { '/cadet-college-admission': 'cadet', '/about': 'about', '/faq': 'faq', '/contact': 'contact', '/how-it-works': 'how-it-works', '/become-a-mentor': 'become-teacher', '/courses': 'courses', '/mentors': 'teachers', '/blog': 'blog', '/webinars': 'webinars' };
  const pathRoute = p => {
    p = String(p || '').replace(/\/+$/, '') || '/'; p = p.replace(BNP, '/').replace(/\/+$/, '') || '/';
    if (PATHPAGES[p]) return { name: PATHPAGES[p] };
    let m = p.match(/^\/policies\/([a-z0-9-]+)$/); if (m) return { name: 'policy', id: m[1] };
    /* /course/<name>-<id> and /mentor/<name>-<id>: the id is what counts (the name may be old or shortened) */
    m = p.match(/^\/course\/([A-Za-z0-9_-]+)$/); if (m) { const f = chFind(COURSES.concat(typeof SECS !== 'undefined' ? SECS : []), m[1]); return { name: 'course', id: f ? f.id : m[1] }; }
    m = p.match(/^\/blog\/([A-Za-z0-9_-]+)$/); if (m) { const f = BLOG.find(b => m[1] === String(b.id).replace(/^bp/, '') || m[1].endsWith('-' + String(b.id).replace(/^bp/, ''))); return { name: 'post', id: f ? f.id : m[1] }; }
    m = p.match(/^\/webinar\/([A-Za-z0-9_-]+)$/); if (m) return { name: 'webinar', id: m[1] };   /* the last ten characters are the webinar's id */
    if (p === '/mentors/cadet') return { name: 'teachers', cadet: true };
    m = p.match(/^\/courses\/([a-z0-9_-]+)$/); if (m) return { name: 'courses', prog: m[1] };
    m = p.match(/^\/mentor\/([A-Za-z0-9_-]+)$/); if (m) { const f = chFind(TEACHERS, m[1]); return { name: 'teacher', id: f ? f.id : m[1] }; }
    return null;
  };
  /* old #-addresses and the clean ones are the same pages: hashPath("#course-7") -> "/course/<name>-7" (null when it has no clean address or the item is not loaded yet) */
  const bnPre = () => lang === 'bn' ? '/bn' : '';
  function hashPath(h) {
    h = String(h || '').replace(/^#/, ''); let m;
    if (/^(about|faq|contact|how-it-works|blog|webinars)$/.test(h)) return '/' + h;
    if ((m = h.match(/^webinar-([A-Za-z0-9_-]+)$/))) return '/webinar/' + m[1];
    if (h === 'courses') return '/courses'; if (h === 'teachers') return '/mentors'; if (h === 'become-teacher') return '/become-a-mentor';
    if ((m = h.match(/^policy-([a-z0-9-]+)$/))) return POL(m[1]) ? '/policies/' + m[1] : null;
    if ((m = h.match(/^course-(.+)$/))) { let c = byId(COURSES, m[1]); if (c && c.parent) c = byId(COURSES, c.parent) || c; return c ? chCoursePath(c) : null; }
    if ((m = h.match(/^teacher-(.+)$/))) { const x = byId(TEACHERS, m[1]); return x && !x.off ? chMentorPath(x) : null; }
    if ((m = h.match(/^post-(.+)$/))) { const b = byId(BLOG, m[1]); return b ? blogPath(b) : null; }
    return null;
  }
  /* the #-form of the page being shown (used to come back to it after a sign-in): "#course-7" for /course/<name>-7 */
  function routeHash() {
    if (location.hash && location.hash !== '#') return location.hash;
    const r = pathRoute(location.pathname); if (!r) return '';
    if (r.name === 'teachers') return '#teachers';
    if (r.name === 'courses') return '#courses';
    return '#' + r.name + (r.id ? '-' + r.id : '');
  }
  function route() {
    if (!location.hash || location.hash === '#') { const pr = pathRoute(location.pathname); if (pr) return pr; }
    const h = (location.hash || '#home').slice(1) || 'home';
    if (window.CHAUTH && CHAUTH.pending) return { name: 'authcb' };   /* coming back from Google: show "Please wait" until the real destination is known */
    if (/^(access_token|refresh_token|error|error_description|error_code|code|type|provider_token)=/.test(h)) return { name: 'authcb' };
    if (h === 'portal') return { name: 'portal', role: null };
    const pm = h.match(/^([stai])-([a-z0-9]+)(?:-(.+))?$/);
    if (pm) return { name: 'portal', role: pm[1], sec: pm[2], arg: pm[3] };
    const em = h.match(/^eps-return(?:-(.+))?$/); if (em) return { name: 'epsres', id: em[1] || '' };
    /* an address cut off after the dash (no id): show the list instead of 'Page not found' */
    if (h === 'teacher-') return { name: 'teachers' };
    if (h === 'course-') return { name: 'courses' };
    if (h === 'courses-intro') return { name: 'courses', intro: true };
    const m = h.match(/^(course|teacher|policy|checkout|post|bundle|bpay|demo|webinar)-(.+)$/);
    if (m) return { name: m[1], id: m[2] };
    return { name: h };
  }
  const TITLES = { home: 'nav_home', courses: 'nav_courses', teachers: 'nav_teachers', 'become-teacher': 'nav_become', 'how-it-works': 'nav_how', cadet: 'nav_cadet', about: 'nav_about', faq: 'nav_faq', blog: 'nav_blog', webinars: 'nav_webinars', contact: 'nav_contact', login: 'login', signup: 'signup' };

  function snapshot() {
    const snap = {};
    $$('#app input, #app textarea, #app select').forEach(el => {
      if (!el.name || el.type === 'file' || el.type === 'password') return;
      if (el.type === 'checkbox') { (snap[el.name] = snap[el.name] || []).push([el.value, el.checked]); }
      else if (el.type === 'radio') { if (el.checked) snap[el.name] = el.value; }
      else snap[el.name] = el.value;
    });
    return snap;
  }
  function restore(snap) {
    Object.keys(snap).forEach(n => {
      const v = snap[n];
      $$(`#app [name="${n}"]`).forEach(el => {
        if (el.type === 'checkbox') { const f = (v || []).find(x => x[0] === el.value); if (f) el.checked = f[1]; }
        else if (el.type === 'radio') el.checked = el.value === v;
        else el.value = v;
      });
    });
  }

  function render(keep) {
    stopSlides(); if (window.CHHA) CHHA.stop();
    userMenu = false;   /* the profile menu never survives a page change */
    const r = route();
    if (r.name !== 'login' && r.name !== 'signup' && r.name !== 'authcb') { try { sessionStorage.setItem('chaatro_prev', routeHash()); } catch (e) {} }   /* "Log in" from the top menu returns here */
    if ((r.name === 'login' || r.name === 'signup') && authUser() && roleReady()) { location.replace(homeHash(true)); return; }
    /* portals need a real Supabase login; teacher/admin/institution roles do not exist server-side yet (PX.view blocks them) */
    if (r.name === 'portal') { if (!authUser()) { if (window.CHAUTH && !CHAUTH.settled) { $('#app').innerHTML = `<section class="sec"><div class="wrap" style="padding:80px 0;text-align:center">${lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…'}</div></section>`; return; } location.replace('#login'); return; } if (!roleReady()) { $('#app').innerHTML = `<section class="sec"><div class="wrap" style="padding:80px 0;text-align:center">${lang === 'bn' ? 'লোড হচ্ছে…' : 'Loading…'}</div></section>`; return; } if (!r.role) { location.replace(homeHash()); return; } }
    const snap = keep && r.name !== 'portal' ? snapshot() : null;
    const V = {
      home: viewHome, blog: viewBlog, post: () => viewPost(r.id), checkout: () => viewCheckout(r.id), epsres: () => viewEpsRes(r.id), bundles: viewBundles, bundle: () => viewBundle(r.id), bpay: () => viewBundlePay(r.id), courses: viewCourses, course: () => viewCourse(r.id), teachers: viewTeachers, teacher: () => viewTeacher(r.id),
      'become-teacher': viewBecome, 'institution-onboard': viewInstOnboard, 'how-it-works': viewHow, about: viewAbout, cadet: viewCadet, faq: viewFaq, contact: viewContact,
      demo: () => viewDemo(r.id),
      webinars: () => viewWeb(''), webinar: () => viewWeb(r.id),
      'become-professional': () => viewPro('apply'), professional: () => viewPro('me'),
      'become-affiliate': () => viewAff('apply'), affiliate: () => viewAff('dash'), 'affiliate-terms': () => viewAff('terms'),
      login: () => viewAuth('login'), signup: () => viewAuth('signup'), authcb: viewAuthCb, policy: () => viewPolicy(r.id),
    };
    const fn = V[r.name] || view404;
    if (r.name === 'portal') {
      document.body.classList.add('in-portal'); document.body.classList.remove('edu-bg');
      $('#hd').innerHTML = ''; $('#ft').innerHTML = '';
      if (window.CHPORTAL && !CHPORTAL.ready()) {   /* the portal code is fetched on demand (js/portal-loader.js); it redraws this page itself when it has arrived */
        const bnL = lang === 'bn';
        $('#app').innerHTML = `<section class="sec"><div class="wrap" style="padding:80px 0;text-align:center" id="pt-wait">${bnL ? 'লোড হচ্ছে…' : 'Loading…'}</div></section>`;
        CHPORTAL.load().catch(() => { const e = $('#pt-wait'); if (e) e.innerHTML = (bnL ? 'পেজটি খোলা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।' : 'Could not open this page. Check your connection and try again.') + ' <a href="" onclick="location.reload();return false">' + (bnL ? 'আবার চেষ্টা' : 'Try again') + '</a>'; });
        document.documentElement.lang = bnL ? 'bn' : 'en';
        return;
      }
      $('#app').innerHTML = window.PX ? PX.view(r.role, r.sec, r.arg) : '';
      document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
      document.title = (window.PX && PX.title ? PX.title() + ' | ' : '') + sname();
      if (window.PX && PX.after) PX.after();
      if (!keep) window.scrollTo(0, 0);
      return;
    }
    document.body.classList.remove('in-portal');
    document.body.classList.toggle('edu-bg', r.name === 'home');   /* the light study texture behind the home page (css/style.css) */
    $('#hd').innerHTML = header(r);
    $('#app').innerHTML = fn();
    $('#ft').innerHTML = footer();
    document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
    let ttl = TITLES[r.name] ? t(TITLES[r.name]) : '';
    if (r.cadet) ttl = t('nc_mt');
    if (cadetCourses()) ttl = t('nc_ct');
    if (r.name === 'course') { const c = byId(COURSES, r.id); if (c) ttl = L(c.title); }
    if (r.name === 'teacher') { const x = byId(TEACHERS, r.id); if (x) ttl = L(x.n); }
    if (r.name === 'policy' && POL(r.id)) ttl = polTitle(r.id);
    if (r.name === 'post') { const x = byId(BLOG, r.id); if (x) ttl = L(x.title); }
    if (r.name === 'checkout' || r.name === 'bpay') ttl = t('ck_t');
    if (r.name === 'epsres') ttl = lang === 'bn' ? 'পেমেন্টের ফলাফল' : 'Payment result';
    if (r.name === 'bundles') ttl = t('bd_t');
    if (r.name === 'bundle') { const x = byId(BUNDLES, r.id); if (x) ttl = L(x.title); }
    document.title = (ttl ? ttl + ' | ' : '') + sname();
    /* Google reads the home page's title and description after the scripts have run, so they are set here too (English first, Bangla when the visitor picks Bangla) */
    const md = document.querySelector('meta[name="description"]');
    if (r.name === 'home') document.title = sname() + ' (Chaatro) – ' + (lang === 'bn' ? 'সারা দেশের সেরা শিক্ষক, অনলাইনে' : 'Best Teachers Across Bangladesh, Online');
    if (md) md.content = lang === 'bn' ? 'সারা বাংলাদেশের সেরা শিক্ষকদের সাথে লাইভ অনলাইন ক্লাস। ক্যাডেট কলেজ, BUET, মেডিকেলসহ সব ভর্তি প্রস্তুতি, আর SSC ও HSC।' : 'Live online classes with the best teachers from across Bangladesh. Top preparation for Cadet College, BUET, medical and other admissions, plus SSC and HSC.';
    if (md && (r.cadet || cadetCourses())) md.content = t(r.cadet ? 'nc_md' : 'nc_cd');
    if (r.name === 'cadet') { const R = cadetData(); document.title = R.title; if (md) md.content = R.desc; }   /* the Cadet page keeps the title and description set in the admin */
    if (r.name === 'home' || r.name === 'courses') results();
    if (r.name === 'teachers') teachersGrid();
    if (r.name === 'home') { startSlides(); if (window.CHHA) CHHA.start(); }
    if (snap) restore(snap);
    prefillAuth();
    mpSync();
    /* an old #-address is shown at its clean address (so shared old links and bookmarks end up on the real page) */
    if (location.hash && location.hash !== '#') { const cp = hashPath(location.hash); if (cp) { try { history.replaceState(null, '', bnPre() + cp + location.search); lastPath = location.pathname; doneHref = location.href; } catch (e) { /* ignore */ } } }
    if (!keep) window.scrollTo(0, 0);
    maybeProfilePrompt();   /* the mandatory name + mobile-number gate, on every page */
    goToApplyForm();        /* just signed in to apply as a teacher: land on the form, not the top of the page */
  }

  /* carousel */
  function showSlide(i) {
    const sl = $$('.slide'); if (!sl.length) return;
    slide = (i + sl.length) % sl.length;
    sl.forEach((s, j) => { s.dataset.on = j === slide ? '1' : ''; s.setAttribute('aria-hidden', j !== slide); });
    $$('.dots button').forEach((d, j) => d.setAttribute('aria-current', j === slide));
  }
  function startSlides() {
    slide = 0;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    timer = setInterval(() => showSlide(slide + 1), 4000);   /* every 4 seconds; after the last slide it comes back to the first */
  }
  function stopSlides() { if (timer) { clearInterval(timer); timer = null; } }

  /* ---------- events ---------- */
  function goFilter() {
    const here = route().name;
    if (here !== 'home' && here !== 'courses') { location.hash = '#courses'; return; }
    results();
    const f = $('#filter'); if (f) f.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function setPick(k, v) { F[k] = v; const ch = $('#chips'); if (ch) ch.innerHTML = chips(); const s = $('#f-' + k); if (s) s.value = v; }

  document.addEventListener('click', async e => {
    /* a click anywhere outside the profile menu closes it (the menu's own button is handled below) */
    if (userMenu && !(e.target.closest && e.target.closest('.umw'))) CHUM.close();
    const rc = e.target.closest && e.target.closest('[data-rcopy]');
    if (rc) {
      const txt = rc.getAttribute('data-rcopy') || '';
      if (!rc.dataset.rlabel) rc.dataset.rlabel = rc.textContent;
      const flash = ok => { rc.textContent = ok ? (lang === 'bn' ? 'কপি হয়েছে ✓' : 'Copied ✓') : (lang === 'bn' ? 'চেপে ধরে কপি করুন' : 'Press & hold to copy'); clearTimeout(rc._rt); rc._rt = setTimeout(() => { rc.textContent = rc.dataset.rlabel || rc.textContent; }, 1800); };
      /* execCommand fallback: works in in-app browsers / webviews where navigator.clipboard is blocked or rejects */
      const fallback = () => { try { const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta); ta.focus(); ta.select(); try { ta.setSelectionRange(0, txt.length); } catch (y) {} const ok = document.execCommand('copy'); ta.remove(); flash(ok); } catch (x) { flash(false); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(() => flash(true), fallback);
      else fallback();
      return;
    }
    const rsel = e.target.closest && e.target.closest('[data-rselect]');
    if (rsel && rsel.select) { try { rsel.focus(); rsel.select(); rsel.setSelectionRange(0, (rsel.value || '').length); } catch (x) {} }
    const gf = e.target.closest('[data-go-filter]');
    if (gf) {
      const k = gf.dataset.goFilter, pg = gf.dataset.prog;
      if (k) setPick('kind', k); if (pg) setPick('program', pg);
      goFilter(); return;
    }
    const pk = e.target.closest('[data-pick]');
    if (pk) {
      F = Object.assign({}, F0, { [pk.dataset.pick]: pk.dataset.val });
      if (pk.dataset.go) { const here = route().name; if (here === 'home' || here === 'courses') { render(true); goFilter(); } else location.hash = '#courses'; }
      else { setPick(pk.dataset.pick, pk.dataset.val); results(); }
      return;
    }
    const a = e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'lang') {
      lang = lang === 'bn' ? 'en' : 'bn'; try { localStorage.setItem('chaatro-lang', lang); } catch (x) { /* ignore */ }
      /* on a clean-address page the address changes with the language (/about <-> /bn/about) */
      { const pth = location.pathname, base = pth.replace(BNP, '/').replace(/\/+$/, '') || '/';
        if (BNP.test(pth) || pathRoute(pth)) { const np = lang === 'bn' ? (base === '/' ? '/bn' : '/bn' + base) : base; if (np !== pth) { try { history.replaceState(null, '', np + location.search + location.hash); lastPath = np; } catch (x) { /* ignore */ } } } }
      closeModal(); render(true); bnLinks(document);
    }
    else if (act === 'scr') { const tr = a.parentElement.querySelector('.scr-t'); tr.scrollBy({ left: +a.dataset.dir * Math.max(240, tr.clientWidth * .85), behavior: 'smooth' }); }
    else if (act === 'logout') { Promise.resolve(window.CHAUTH && CHAUTH.signOut()).then(() => { if (route().name === 'portal') location.hash = '#home'; else render(true); }); }
    else if (act === 'menu') { menuOpen = !menuOpen; $('#hd').innerHTML = header(route()); }
    else if (act === 'becomement') {   /* the small "Become a mentor" link at the bottom of the student portal: note the interest (so the Not applied yet list and the next login know), then open the application form */
      try { localStorage.setItem('chaatro_goform', '1'); } catch (x) {}
      (async () => { try { const tk = await CHAUTH.token(); if (tk) fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'mentor_intent' }) }).catch(() => {}); } catch (x) { /* the link still works */ } })();
    }
    else if (act === 'umenu') { userMenu = !userMenu; CHUM.paint(a); }
    else if (act === 'switchacct') { e.preventDefault(); if (window.CHAUTH && CHAUTH.switchView) { CHAUTH.switchView(); const to = CHAUTH.home(); if (location.hash === to) render(false); else location.hash = to; } }
    else if (act === 'nointro') { location.hash = '#courses'; }
    else if (act === 'reset' && introOnly()) { F = Object.assign({}, F0); location.hash = '#courses'; }
    else if (act === 'reset') { F = Object.assign({}, F0); const keepScroll = window.scrollY; render(true); window.scrollTo(0, keepScroll); }
    else if (act === 'next') { showSlide(slide + 1); stopSlides(); }
    else if (act === 'prev') { showSlide(slide - 1); stopSlides(); }
    else if (act === 'dot') { showSlide(+a.dataset.i); stopSlides(); }
    else if (act === 'hafind') goFilter();
    else if (act === 'coupon-note') { location.hash = '#courses'; }
    else if (act === 'bapply') {
      const b = byId(BUNDLES, a.dataset.id), code = ($('#bcpn').value || '').trim().toUpperCase(); BCO.id = b.id; BCO.input = code;
      a.disabled = true;
      const cp = window.CHCAT && CHCAT.checkCoupon ? await CHCAT.checkCoupon(code, { bid: b.id }) : null;
      if (cp) { BCO.code = code; BCO.err = false; } else { BCO.code = ''; BCO.err = !!code; }
      render(true);
    }
    else if (act === 'apply') {
      const code = ($('#cpn').value || '').trim().toUpperCase(); CO.input = code;
      a.disabled = true;
      const cp = window.CHCAT && CHCAT.checkCoupon ? await CHCAT.checkCoupon(code, { cid: CO.id }) : null;
      if (cp) { CO.code = code; CO.err = false; } else { CO.code = ''; CO.err = !!code; }
      if ($('#ck-wrap')) render(true); else refreshCheckout();
    }
    else if (act === 'refapply') { applyRef(a); }
    else if (act === 'terms') { e.preventDefault(); openTerms(); }
    else if (act === 'termsok') { closeModal(true); const tb = $('#ck_terms'); if (tb) { tb.checked = true; const er = $('#e-pay'); if (er) er.textContent = ''; } }
    else if (act === 'wallet') { CO.wallet = a.checked ? 1e9 : 0; render(true); }
    else if (act === 'ytplay') { const id = a.dataset.yt; if (id) { const slot = document.createElement('div'); slot.className = 'vp-slot'; a.parentNode.insertBefore(slot, a); slot.appendChild(a); a.outerHTML = `<div class="vp vp-on"><iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><button type="button" class="vp-x" aria-label="${lang === 'bn' ? 'ভিডিও বন্ধ করুন' : 'Close video'}">×</button></div>`; miniVideo(slot); } }
    else if (act === 'receipt') { if (LASTRC && window.XL) XL.receipt(LASTRC); }
    else if (act === 'enroll' && /^pv-/.test(String(CO && CO.id))) { alert(lang === 'bn' ? 'এটি শুধু প্রিভিউ। কোর্সটি এখনো লাইভ হয়নি, তাই কেনা যাবে না।' : 'This is only a preview. The course is not live yet, so it cannot be bought.'); }
    else if (act === 'enroll') { const sid = secPick(byId(COURSES, CO.id) || {}) || CO.id, r = buyBlock(byId(COURSES, sid)); if (r) { if (!portalBounce()) alert(r); return; } location.hash = '#checkout-' + sid; }
    else if (act === 'pick-sec') { CO.sec = a.dataset.id; const sc = window.scrollY; render(true); window.scrollTo(0, sc); }
    else if (act === 'scroll-co') { const c = $('#checkout'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (act === 'scroll-form') { const c = $('#apply'); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (act === 'cdtab' || act === 'gotab') {
      /* Daraz-style tab bar: a tap scrolls to that part of the page; the active tab follows the scroll (spyTabs) */
      const k = a.dataset.tab; let tg = act === 'cdtab' ? document.querySelector('[data-cdp="' + k + '"]') : document.getElementById(k); if (!tg) return;
      if (tg.classList.contains('tp-card')) { const sc = tg.closest('.scr-t'); if (sc) sc.scrollTo({ left: tg.offsetLeft - sc.offsetLeft, behavior: 'smooth' }); tg = tg.closest('.blk') || tg; }
      const nav = a.closest('.sticky-tabs'), off = (nav ? nav.offsetHeight : 48) + ($('.hd') ? $('.hd').offsetHeight : 64) + 8;
      window.scrollTo({ top: tg.getBoundingClientRect().top + window.pageYOffset - off, behavior: 'smooth' });
    }
    else if (act === 'okrefresh') { closeModal(); if (window.PX && PX.refresh && /^#(s|t|a)(-|$)/.test(location.hash)) PX.refresh(); else render(true); }
    else if (act === 'close') closeModal();
    else if (act === 'rmfile') { UP[a.dataset.k].splice(+a.dataset.i, 1); $('#fl-' + a.dataset.k).innerHTML = fileList(a.dataset.k); }
    if (menuOpen && e.target.closest('#nav a')) { menuOpen = false; }
  });

  const onFilter = e => {
    if (e.target.classList && e.target.classList.contains('mp-q')) { mpFilter(e.target); return; }
    const el = e.target.closest('[data-f]');
    if (el) { F[el.dataset.f] = el.type === 'range' ? +el.value : el.value; if (el.dataset.f === 'max') $('#maxv').textContent = money(F.max); const ch = $('#chips'); results(); return; }
    const tf = e.target.closest('[data-tf]');
    if (tf) { TF[tf.dataset.tf] = tf.value; teachersGrid(); return; }
    const co = e.target.closest('[data-co]');
    if (co) { CO[co.dataset.co] = co.value; if (co.dataset.co === 'pref') return; if (co.dataset.co === 'fmt') CO.plan = 'x'; refreshCheckout(); return; }
    const up = e.target.closest('[data-up]');
    if (up && e.type === 'change') { addFiles(up.dataset.up, up.files); up.value = ''; }
    if (e.target.name === 'pay' && e.target.type === 'radio') {
      CO.pay = e.target.value; $$('.pays .opt').forEach(o => o.classList.toggle('on', o.contains(e.target)));
      const pn = $('#pay-note'); if (pn) pn.innerHTML = payNote(); const ep = $('#e-pay'); if (ep) ep.textContent = ''; return;
    }
    if (e.target.type === 'radio' && e.target.closest('.m-box')) { $$('.m-box .opt').forEach(o => o.classList.toggle('on', o.contains(e.target) && e.target.checked)); }
    /* the pick-dropdowns: keep the summary line current, and ask for the subject name when "Other" is ticked */
    if (e.target.type === 'checkbox' && e.target.closest('.mpick')) mpSync(e.target.closest('form') || document);
    if (e.target.type === 'checkbox' && e.target.name === 'subjects') {
      const w = document.getElementById('subjOther-wrap');
      if (w) w.hidden = !$$('input[name=subjects]:checked', e.target.form || document).some(x => x.value === 'other');
    }
  };
  document.addEventListener('input', onFilter);
  document.addEventListener('change', onFilter);

  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    const kind = f.dataset.form;
    if (kind === 'teacher') return teacherSubmit(f);
    if (kind === 'institution') return instSubmit(f);
    if (kind === 'profile') return profileSubmit(f);
    const errs = {};
    $$('[required]', f).forEach(el => { if (!el.value.trim()) errs[el.name] = t('e_req'); });
    ['en_phone', 'c_phone'].forEach(nm => { const inp = f.elements[nm]; if (inp && inp.value.trim() && !readPhone(f, nm).ok) errs[nm] = t('e_phone'); });
    let dest = null;
    if (kind === 'login' || kind === 'signup') return;
    showErrors(f, errs); if (Object.keys(errs).length) return;
    if (dest) { location.hash = dest; return; }
    if ((kind === 'checkout' || kind === 'bcheckout') && $('#ck_terms') && !$('#ck_terms').checked) { const e = $('#e-pay'); if (e) e.textContent = lang === 'bn' ? 'এগিয়ে যেতে শর্তাবলিতে টিক দিন' : 'Please tick the box to agree to the Terms and Conditions'; $('#ck_terms').focus(); return; }
    if ((kind === 'checkout' || kind === 'enroll' || kind === 'bcheckout') && payClosed()) { const e = $('#e-pay') || $('.m-box .err'); if (e) e.textContent = closedMsg(); else alert(closedMsg()); return; }
    /* an admin, a teacher, or the course's own mentor never gets as far as paying (the server refuses it too) */
    if (kind === 'checkout' || kind === 'enroll' || kind === 'bcheckout') {
      let bl = ''; try { bl = kind === 'bcheckout' ? buyBlock((bundleCalc(byId(BUNDLES, f.dataset.id) || {}) || {}).cs || []) : buyBlock(byId(COURSES, CO.id)); } catch (e) { bl = ''; }
      if (bl) { const e = $('#e-pay') || $('.m-box .err'); if (e) e.textContent = bl; else alert(bl); return; }
    }
    const noOnline = () => { const e = $('#e-pay'); if (e) e.textContent = t('ck_online_err'); };
    if (kind === 'bcheckout') { if (epsOn()) startBundleEps(f); else noOnline(); return; }
    if (kind === 'checkout' || kind === 'enroll') {
      const c0 = byId(COURSES, CO.id);
      if (c0 && (secFull(c0.id) || (!c0.formats.includes('one') && !c0.parent && !(c0.secs && c0.secs.length) && c0.seats <= 0))) { const e = $('#e-pay') || $('.m-box .err'); if (e) e.textContent = t('seats_full'); else alert(t('seats_full')); return; }
    }
    if (kind === 'checkout') { if (epsOn()) startEps(f); else noOnline(); return; }
    if (kind === 'enroll') {
      { const c1 = byId(COURSES, CO.id); if (!c1.formats.includes('one')) c1.seats = Math.max(0, c1.seats - 1); }
      const c = byId(COURSES, CO.id), k = calc(c, CO), oid = 'CHT-' + String(100000 + Math.floor(Math.random() * 899999));
      mkRc(f, oid, [[t('nav_courses'), L(c.title)], [t('rc_teacher'), L(teacherOf(c).n)]], money(k.now));
      $('.m-box').innerHTML = `<button class="m-x" data-act="close" aria-label="${t('close')}">${ic('close')}</button><div class="done"><span class="done-i">${ic('check')}</span><h3>${t('order_t')}</h3><p>${t('order_d')}</p>
        <dl class="sum"><div><dt>${t('order_id')}</dt><dd>${oid}</dd></div><div><dt>${t('nav_courses')}</dt><dd>${esc(L(c.title))}</dd></div><div class="now"><dt>${t('sum_now')}</dt><dd>${money(k.now)}</dd></div></dl>
        <div class="btns"><button type="button" class="btn btn-p" data-act="receipt">${ic('download')} ${t('rc_btn')}</button> <button class="btn btn-o" data-act="close">${t('close')}</button></div></div>`;
    } else if (kind === 'contact') {
      const cem = f.elements.c_email ? f.elements.c_email.value.trim() : '';
      if (cem && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cem)) { const ee = $('#e-c_email'); if (ee) ee.textContent = t('e_email'); return; }
      const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
      sendForm('contact', { name: f.elements.c_name.value.trim(), phone: readPhone(f, 'c_phone').value || f.elements.c_phone.value.trim(), email: cem, topic: f.elements.c_topic.value, message: f.elements.c_msg.value.trim(), website: f.elements.website ? f.elements.website.value : '' }, []).then(sent => {
        if (!sent.ok) { btn.disabled = false; alert(sent.msg); return; }
        $('#ct-wrap').innerHTML = `<div class="done"><span class="done-i">${ic('check')}</span><h3>${t('ct_done')}</h3><p>${t('ct_done_d')}</p></div>`; CHOK(t('ct_done_d'), { title: t('ct_done') });
      });
    } else {
      location.hash = '#s-home';
    }
  });

  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  ['dragover', 'dragleave', 'drop'].forEach(ev => document.addEventListener(ev, e => {
    const z = e.target.closest && e.target.closest('[data-dz]'); if (!z) return;
    e.preventDefault();
    z.classList.toggle('over', ev === 'dragover');
    if (ev === 'drop' && e.dataTransfer) addFiles(z.dataset.dz, e.dataTransfer.files);
  }));

  window.CH = { anyIntro: () => liveCourses().some(hasIntro), openModal, closeModal, routeHash, rich, plain, SLIDES: SLIDES_ALL, ytId, player, lang: () => lang, num, money, esc, L, fdate, byId, ic, avatar, rate, PCOLOR, planOptions, planLabel, firstOf, cyc, couponFor, rerender: () => render(true), t };
  /* the ছাত্র logo loading animation, shown while a new website page is drawn (same look as the first-load splash).
     It covers the moment the new page is being rendered, then fades out once the page has painted. Website pages only. */
  function bootSplashShow() {
    let sp = document.getElementById('boot-splash');
    if (!sp) { sp = document.createElement('div'); sp.id = 'boot-splash'; sp.className = 'boot-splash'; sp.innerHTML = '<img src="img/logo.png" alt="' + esc(sname()) + '" class="boot-logo" width="400" height="120">'; document.body.appendChild(sp); }
    sp.classList.remove('boot-hide');
  }
  function bootSplashHide() {
    const sp = document.getElementById('boot-splash'); if (!sp) return;
    sp.classList.add('boot-hide');
    setTimeout(() => { if (sp && sp.parentNode && sp.classList.contains('boot-hide')) sp.parentNode.removeChild(sp); }, 450);
  }
  /* in Bangla every link to a clean-address page goes to its /bn/ twin (so a copied or middle-clicked link opens the Bangla page) */
  const CLEANP = /^\/(cadet-college-admission|about|faq|contact|how-it-works|courses|course\/|mentors|mentor\/|blog|policies\/)/;
  function bnLinks(root) {
    if (lang !== 'bn' || !root || !root.querySelectorAll) return;
    const fix = a => { const h = a.getAttribute('href'); if (h && h[0] === '/' && !BNP.test(h) && CLEANP.test(h)) a.setAttribute('href', '/bn' + h); };
    if (root.matches && root.matches('a[href]')) fix(root);
    root.querySelectorAll('a[href^="/"]').forEach(fix);
  }
  try { const mo = new MutationObserver(ms => { if (lang !== 'bn') return; ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) bnLinks(n); })); }); ['hd', 'app', 'ft'].forEach(id => { const el = document.getElementById(id); if (el) mo.observe(el, { childList: true, subtree: true }); }); } catch (e) { /* links stay English */ }
  /* one place for "the address changed": a #-change, or a clean-address page opened/left with the back button or a click */
  let lastPath = location.pathname, doneHref = '';
  const onNav = () => {
    doneHref = location.href;
    { const pr = pathRoute(location.pathname); if (pr && pr.name === 'courses') F.program = pr.prog && PROGRAMS.some(p => p.id === pr.prog) ? pr.prog : 'all'; if (pr && pr.cadet) Object.assign(TF, { q: '', inst: 'all', subject: 'all' }); }   /* /courses/<program> opens the list already filtered */
    menuOpen = false; { const m0 = $('#modal'); if (m0 && m0.dataset.keep) m0.removeAttribute('data-keep'); else closeModal(); } if (CH.beforeRoute) CH.beforeRoute();
    const toPortal = route().name === 'portal';
    if (!toPortal) bootSplashShow();
    render(false);
    maybeProfilePrompt();   /* the portal pages return early from render(), so ask here too */
    if (!toPortal) requestAnimationFrame(() => requestAnimationFrame(bootSplashHide));
  };
  window.addEventListener('hashchange', () => {
    if (location.href === doneHref) return;   /* the back button changed the page and the #: already handled */
    /* on a clean-address page (e.g. /about), opening a #-page makes the address "/#page" so it stays tidy */
    if (location.pathname !== '/' && pathRoute(location.pathname) && location.hash && location.hash !== '#') { try { history.replaceState(null, '', '/' + location.search + location.hash); lastPath = '/'; } catch (e) { /* ignore */ } }
    onNav();
  });
  window.addEventListener('popstate', () => { if (location.pathname !== lastPath) { lastPath = location.pathname; onNav(); window.dispatchEvent(new Event('chpage')); } });
  /* clicking a link to a clean-address page (or to a #-page while on one) changes the page without a full reload */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    let u; try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    const toPage = pathRoute(u.pathname) && !u.hash;
    const toHash = u.pathname === '/' && u.hash && u.hash !== '#' && location.pathname !== '/';
    if (!toPage && !toHash) return;
    if (u.pathname === location.pathname && u.hash === location.hash) { e.preventDefault(); return; }
    e.preventDefault();
    const cp = toHash ? hashPath(u.hash) : null;
    try { history.pushState(null, '', cp ? bnPre() + cp + u.search : u.pathname + u.search + u.hash); } catch (x) { location.href = u.href; return; }
    lastPath = location.pathname; onNav(); window.dispatchEvent(new Event('chpage'));
  });
  /* sign-in sends several 'chauth' signals one after another (user, role, session): handle them together, so the page is drawn once, not flickering */
  let chauthT = 0;
  window.addEventListener('chauth', () => { clearTimeout(chauthT); chauthT = setTimeout(onChauth, 80); });
  const onChauth = () => { const r = route(); if (r.name === 'login' || r.name === 'signup') { if (authUser() && roleReady()) location.replace(homeHash(true)); return; } if (r.name === 'portal' || r.name === 'become-teacher' || r.name === 'checkout' || r.name === 'bpay') render(true); else if (r.name !== 'authcb') { $('#hd').innerHTML = header(r); prefillAuth(); } maybeProfilePrompt(); };
  /* the first page is drawn once the live catalog has arrived (catalog-live.js waits at most 3 seconds) */
  const boot = () => { { const pr = pathRoute(location.pathname); if (pr && pr.name === 'courses' && pr.prog && PROGRAMS.some(p => p.id === pr.prog) && (!location.hash || location.hash === '#')) F.program = pr.prog; } render(false); };
  const first = () => (window.CHCAT ? CHCAT.ready : Promise.resolve()).then(boot);
  if (document.readyState !== 'loading') first(); else document.addEventListener('DOMContentLoaded', first);
})();
