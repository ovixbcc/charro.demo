/* Saves the admin pages to the database. The original panel keeps working on its in-memory lists; this file
   1) fills those lists from /api/admin/data (only what the open page needs and the admin level may see), and
   2) after every action sends only what changed back to the server (only what the level may change).
   The public site does NOT read this data yet, so the built-in lists are put back whenever the admin leaves the panel.
   Loads before portal-admin-live.js (which asks it to draw these pages). */
(function () {
  'use strict';
  const A = window.CHAUTH, PX = window.PX; if (!A || !PX) return;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const DB = PX.DB;
  const clone = x => JSON.parse(JSON.stringify(x));
  const fill = (arr, items) => { arr.length = 0; items.forEach(x => arr.push(x)); };
  const BUILTIN = { programs: clone(PROGRAMS), course_types: clone(CTYPES), subjects: clone(SUBJECTS), courses: clone(COURSES), bundles: clone(BUNDLES), reviews: clone(REVIEWS), posts: clone(BLOG) };
  const BUILTIN_SITE = SITE.data;   /* the panel never changes this object: it is given a fresh one */
  const DEF = { policies: clone(DB.policies), badges: clone(DB.badges), refS: clone(DB.settings.refS), refT: clone(DB.settings.refT), refDisc: clone(DB.settings.refDisc), share: DB.settings.share, channels: clone(DB.settings.channels) };
  /* batch 4 lists (the built-in sample entries are removed for a real admin, so these start empty) */
  const emptyLists = () => {
    ['payouts', 'tickets', 'inst', 'resched', 'tgroups', 'manualPays', 'subOrders', 'payoutReqs', 'holidays', 'stickets'].forEach(k => { DB.bal = null; if (DB[k]) DB[k].length = 0; else DB[k] = []; });
    DB.subFlags = {}; DB.stuNotes = {}; DB.tflags = {}; DB.tpayAcc = {}; DB.jsErrors = [];
  };
  DB.manualPays = []; DB.subOrders = []; DB.subFlags = {}; DB.stuNotes = {}; DB.tflags = {}; DB.jsErrors = [];
  /* text typed by the public may contain "<": swap the look-alike in, so saving a record that quotes it is not refused */
  const plain = (v, max) => String(v == null ? '' : v).replace(/<(?=[a-zA-Z/!?])/g, '‹').slice(0, max);
  const day = iso => { const t = Date.parse(iso); return isFinite(t) ? new Date(t + 6 * 3600000).toISOString().slice(0, 10) : ''; };   /* Dhaka date */
  const TOPIC = { s: ['কোর্স সম্পর্কে', 'About a course'], t: ['মেন্টর হতে চাই', 'I want to teach'], p: ['পেমেন্ট', 'Payment'], o: ['অন্যান্য', 'Other'] };
  const values = o => Object.keys(o).map(k => o[k]);
  const byKey = rows => { const o = {}; rows.forEach(r => { o[r.id] = clone(r.data); }); return o; };
  const newestFirst = rows => copies(rows).reverse().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const pick = (o, keys) => { const x = {}; keys.forEach(k => { if (o[k] !== undefined) x[k] = o[k]; }); return x; };
  const INST_KEYS = ['id', 'status', 'name', 'type', 'address', 'contact', 'desig', 'phone', 'email', 'est', 'msg', 'logo', 'seats', 'cids', 'at', 'apprAt', 'reason'];

  const PCOLS = ['#8C52FF', '#6B34E0', '#4A2BA8', '#241545', '#7A3FF0', '#17102B'];
  /* built-in items first (replaced by the saved version if there is one), then the added ones */
  const overlay = (base, rows) => { const saved = {}; rows.forEach(r => { saved[r.id] = r.data; }); const out = clone(base).map(x => (saved[x.id] ? Object.assign(x, clone(saved[x.id])) : x)); rows.forEach(r => { if (!base.some(x => x.id === r.id)) out.push(clone(r.data)); }); return out; };

  /* "featured on the home page" is chosen on the content page and saved on its own, so it is not part of a course */
  const saved = (c, state) => { const x = Object.assign({}, c, { state }); delete x.featured; return x; };
  const copies = rows => rows.map(r => clone(r.data));
  /* website settings: one record per part, always complete, so that "reset" is saved like any other change */
  const str = v => (typeof v === 'string' ? v : '');
  /* the Cadet page: always complete (empty field / empty list = the built-in text) */
  const cs = (v, max) => plain(str(v).trim(), max);
  const strs = a => (Array.isArray(a) ? a : []).map(x => cs(x, 240)).filter(Boolean).slice(0, 12);
  const cadetLang = o => { o = o || {}; const day = str(o.updated).trim(); return { title: cs(o.title, 160), desc: cs(o.desc, 320), h1: cs(o.h1, 160), lead: cs(o.lead, 700), alt: cs(o.alt, 200), updated: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : '', facts: strs(o.facts),
    sections: (Array.isArray(o.sections) ? o.sections : []).map(x => ({ h: cs(x && x.h, 160), p: cs(x && x.p, 8000) })).filter(x => x.h || x.p).slice(0, 30),
    faq: (Array.isArray(o.faq) ? o.faq : []).map(x => ({ q: cs(x && x.q, 300), a: cs(x && x.a, 3000) })).filter(x => x.q && x.a).slice(0, 40) }; };
  const cadetRec = c => { c = c || {}; return { id: 'cadet', img: str(c.img), bn: cadetLang(c.bn), en: cadetLang(c.en) }; };
  const siteList = () => {
    const d = SITE.data, b = d.brand || {}, bar = d.bar || {}, tx = d.texts || {}, hidden = {};
    Object.keys((d.nav || {}).hidden || {}).forEach(k => { hidden[k] = !!d.nav.hidden[k]; });
    return [
      { id: 'brand', name: str(b.name), logo: str(b.logo), logoFooter: str(b.logoFooter), favicon: str(b.favicon), color: str(b.color), copyright: str(b.copyright), onboardVideo: str(b.onboardVideo), social: ['facebook', 'whatsapp', 'tiktok', 'linkedin', 'instagram'].reduce((o, k) => { o[k] = str((b.social || {})[k]); return o; }, {}) },
      { id: 'bar', on: !!bar.on, text: { bn: str((bar.text || {}).bn), en: str((bar.text || {}).en) }, link: str(bar.link), bg: str(bar.bg) },
      { id: 'nav', hidden },
      { id: 'texts', bn: Object.assign({}, tx.bn), en: Object.assign({}, tx.en) },
      cadetRec(d.cadet),
    ].concat(CH.SLIDES.map(x => { const o = (d.slides || {})[x.k] || {}; return { id: 'slide_' + x.k, off: !!o.off, img: str(o.img) }; }));
  };
  const sitePut = rows => {
    const d = SITE.def();
    rows.forEach(r => {
      const v = clone(r.data); delete v.id;
      if (r.id.indexOf('slide_') === 0) d.slides[r.id.slice(6)] = v; else if (d[r.id]) d[r.id] = Object.assign(d[r.id], v);
    });
    SITE.noStore = true; SITE.use(d);
  };

  /* built-in policies and badges: a deleted one stays in the list as a "removed" mark, so it does not come back */
  const withRemoved = (list, base) => list.concat(base.filter(x => !list.some(y => y.id === x.id)).map(x => ({ id: x.id, removed: true })));
  const kept = (base, rows) => overlay(base, rows).filter(x => !x.removed);
  const refPart = id => (id === 's' ? 'refS' : id === 'disc' ? 'refDisc' : 'refT');
  /* payment switches start with every old cash/card channel off: only what was saved is shown as on */
  const CHANNELS_OFF = { cash: false, bkash: false, ssl: false };

  /* the decision log: the first save of a built-in item or of a single settings record is a change, not a new item;
     such records have no title of their own, so one is taken from the built-in list */
  const SINGLE = ['featured', 'site', 'referral', 'settings', 'gateway'];
  const readable = x => {
    const base = { policies: DEF.policies, badges: DEF.badges, programs: BUILTIN.programs, course_types: BUILTIN.course_types, subjects: BUILTIN.subjects }[x.c];
    const own = base && base.find(y => y.id === x.record), out = Object.assign({}, x);
    if (out.action === 'create' && (own || SINGLE.includes(x.c))) out.action = 'update';
    if (!out.title && own) out.title = own.title || own.name || own.bn || '';
    if (x.c === 'referral') out.title = x.record === 's' ? T('স্টুডেন্ট রেফারেল', 'Student referral') : T('মেন্টর রেফারেল', 'Mentor referral');
    else if (!out.title && SINGLE.includes(x.c)) out.title = '—';
    return out;
  };

  /* collection -> how to read it from the panel (list) and how to put saved rows into the panel (put) */
  const COLS = {
    programs: { list: () => PROGRAMS, put: rows => { fill(PROGRAMS, overlay(BUILTIN.programs, rows)); PROGRAMS.forEach((p, i) => { if (!CH.PCOLOR[p.id]) CH.PCOLOR[p.id] = PCOLS[i % PCOLS.length]; }); } },
    course_types: { list: () => CTYPES, put: rows => fill(CTYPES, overlay(BUILTIN.course_types, rows)) },
    subjects: { list: () => SUBJECTS, put: rows => fill(SUBJECTS, overlay(BUILTIN.subjects, rows)) },
    courses: {
      list: () => COURSES.map(c => saved(c, 'live')).concat((DB.offList || []).map(c => saved(c, 'off'))),
      put: rows => {   /* split first, then drop the state field (the lists themselves say whether a course is on or off) */
        const on = [], off = []; rows.forEach(r => { const c = clone(r.data); (c.state === 'off' ? off : on).push(c); delete c.state; });
        DB.offList = DB.offList || []; fill(DB.offList, off); fill(COURSES, on);
      },
    },
    course_requests: { list: () => DB.newCourses, put: rows => fill(DB.newCourses, rows.map(r => clone(r.data))), canDelete: true },
    bundles: { list: () => BUNDLES, put: rows => fill(BUNDLES, copies(rows).reverse()), canDelete: true },
    announcements: { list: () => DB.announcements, put: rows => { DB.announcements = DB.announcements || []; fill(DB.announcements, copies(rows).reverse()); }, canDelete: true },
    featured: { list: () => [{ id: 'home', courses: COURSES.filter(c => c.featured).map(c => c.id) }], put: rows => { const ids = (rows[0] && rows[0].data.courses) || []; COURSES.forEach(c => { c.featured = ids.includes(c.id); }); } },
    reviews: { list: () => REVIEWS, put: rows => { window.CH_ADMIN_REVIEWS = true; fill(REVIEWS, copies(rows).reverse()); }, canDelete: true },
    blog_posts: { list: () => DB.blogReq, put: rows => fill(DB.blogReq, copies(rows).reverse()), canDelete: true },
    site: { list: siteList, put: sitePut },
    policies: { list: () => withRemoved(DB.policies, DEF.policies), put: rows => { DB.policies = kept(DEF.policies, rows); }, canDelete: true },
    badges: { list: () => withRemoved(DB.badges, DEF.badges), put: rows => { DB.badges = kept(DEF.badges, rows); }, canDelete: true },
    coupons: { list: () => DB.coupons, put: rows => { DB.coupons = copies(rows).reverse(); } },
    referral: {
      list: () => ['s', 't', 'disc'].map(id => ({ id, type: DB.settings[refPart(id)].type, v: DB.settings[refPart(id)].v })),
      put: rows => ['s', 't', 'disc'].forEach(id => { const r = rows.find(x => x.id === id); DB.settings[refPart(id)] = r ? { type: r.data.type, v: r.data.v } : clone(DEF[refPart(id)]); }),
    },
    settings: {
      list: () => [{ id: 'general', share: DB.settings.share, channels: { cash: !!DB.settings.channels.cash, bkash: !!DB.settings.channels.bkash, ssl: !!DB.settings.channels.ssl } }],
      put: rows => { const d = rows[0] && rows[0].data; DB.settings.share = d ? d.share : DEF.share; DB.settings.channels = clone(d ? d.channels : CHANNELS_OFF); },
    },
    gateway: {
      list: () => { const e = PGW.get().eps; return [{ id: 'eps', on: !!e.on, def: !!e.def, bn: e.bn, en: e.en }]; },
      put: rows => { const d = PGW.def(); if (rows[0]) { const v = clone(rows[0].data); delete v.id; d.eps = Object.assign(d.eps, v); } PGW.hold(d); },
    },
    staff: { list: () => DB.employees, put: rows => { DB.employees = copies(rows); } },
    history: { list: () => [], put: rows => { DB.history = copies(rows).map(readable); } },   /* the decision log: read only */
    /* src: every teacher's earned / paid / due from the server's single ledger (never typed by hand) */
    payouts: { list: () => DB.payouts, put: (rows, src) => { fill(DB.payouts, newestFirst(rows)); DB.bal = src || null; },
      src: async () => (await get('/api/admin/data?balances=1')).rows },
    manual_payments: { list: () => DB.manualPays, put: rows => fill(DB.manualPays, newestFirst(rows)) },
    reschedules: { list: () => DB.resched, put: rows => fill(DB.resched, newestFirst(rows)), canDelete: true },
    teacher_groups: { list: () => DB.tgroups, put: rows => fill(DB.tgroups, copies(rows)), canDelete: true },
    teacher_flags: { list: () => values(DB.tflags), put: rows => { DB.tflags = byKey(rows); } },
    teacher_payouts: { list: () => values(DB.tpayAcc), put: rows => { DB.tpayAcc = byKey(rows); } },
    payout_requests: { list: () => DB.payoutReqs, put: rows => fill(DB.payoutReqs, newestFirst(rows)), canDelete: true },
    holidays: { list: () => DB.holidays, put: rows => fill(DB.holidays, copies(rows)), canDelete: true },
    js_errors: { list: () => DB.jsErrors, put: rows => fill(DB.jsErrors, newestFirst(rows)), canDelete: true },
    support_tickets: { list: () => DB.stickets, put: rows => fill(DB.stickets, newestFirst(rows)) },
    student_notes: { list: () => values(DB.stuNotes), put: rows => { DB.stuNotes = byKey(rows); } },
    /* src: read-only rows from elsewhere that the page shows next to what is saved */
    sub_flags: {
      src: async () => { const out = []; for (let page = 1; page <= 20; page++) { const j = await get('/api/admin/orders?status=paid&size=50&page=' + page); out.push(...j.orders); if (out.length >= j.total || !j.orders.length) break; } return out; },
      list: () => values(DB.subFlags), put: (rows, src) => { DB.subFlags = byKey(rows); fill(DB.subOrders, src || []); },
    },
    /* a website message becomes a ticket; only its status and notes are saved */
    tickets: {
      src: async () => (await get('/api/admin/data?inbox=messages')).rows,
      list: () => DB.tickets.map(t => ({ id: t.id, name: t.name, status: t.status, notes: t.notes })),
      put: (rows, src) => {
        const saved = byKey(rows);
        fill(DB.tickets, (src || []).map(m => {
          const id = 'cm_' + m.id, x = saved[id] || {}, tp = TOPIC[m.topic];
          return { id, by: 'c', name: plain(m.name, 120), phone: m.phone + (m.email ? ' · ' + plain(m.email, 160) : ''), subject: tp ? T(tp[0], tp[1]) : plain(m.topic, 40) || '—', cat: tp ? T(tp[0], tp[1]) : '—', status: x.status || 'open', date: day(m.at), at: m.at, text: m.message, notes: clone(x.notes || []), msgs: [{ from: 'u', text: m.message, at: day(m.at), files: [] }] };
        }));
      },
    },
    /* an application from the website form shows as "pending" until the admin changes it; then the saved copy is used */
    institutions: {
      src: async () => (await get('/api/admin/data?inbox=institutions')).rows,
      list: () => DB.inst.map(i => pick(i, INST_KEYS)),
      put: (rows, src) => {
        const saved = byKey(rows), seen = new Set();
        const web = (src || []).map(a => { seen.add(a.ref); return saved[a.ref] || { id: a.ref, status: ['active', 'rejected'].includes(a.review) ? a.review : 'pending', name: plain(a.name, 160) || '—', type: plain(a.type, 20), address: plain(a.address, 300), contact: plain(a.contact, 120), desig: plain(a.desig, 80), phone: plain(a.phone, 30), email: plain(a.email, 200), est: Math.max(0, Math.min(1000000, parseInt(a.est, 10) || 0)), msg: plain(a.msg, 3000), logo: '', seats: 0, cids: [], at: day(a.at), apprAt: '' }; });
        const own = copies(rows).filter(x => !seen.has(x.id)).reverse();
        fill(DB.inst, own.concat(web).map(x => Object.assign(clone(x), { members: [] })));
      },
    },
  };
  /* who may see (r) and change (w) each collection: the same table as api/admin/_collections.js, which enforces it */
  const ACADEMIC = ['super', 'academic'], CONTENT_R = ['super', 'academic', 'dev'], DEV = ['super', 'dev'], SUPER = ['super'], PRICE_R = ['super', 'accounts', 'dev'];
  const MONEY = ['super', 'accounts'], HELP = ['super', 'accounts', 'academic'], ALL = ['super', 'accounts', 'academic', 'dev'];
  const ACCESS = {
    programs: { r: ACADEMIC, w: ACADEMIC }, course_types: { r: ACADEMIC, w: ACADEMIC }, subjects: { r: ACADEMIC, w: ACADEMIC }, courses: { r: CONTENT_R, w: ACADEMIC }, course_requests: { r: ACADEMIC, w: ACADEMIC }, bundles: { r: ACADEMIC, w: ACADEMIC },
    announcements: { r: CONTENT_R, w: DEV }, featured: { r: CONTENT_R, w: DEV }, reviews: { r: ACADEMIC, w: ACADEMIC }, blog_posts: { r: CONTENT_R, w: DEV }, site: { r: DEV, w: DEV },
    policies: { r: DEV, w: DEV }, badges: { r: DEV, w: DEV }, coupons: { r: PRICE_R, w: SUPER }, referral: { r: PRICE_R, w: SUPER }, settings: { r: DEV, w: DEV }, gateway: { r: DEV, w: DEV }, staff: { r: SUPER, w: SUPER }, history: { r: DEV, w: [] },
    payouts: { r: MONEY, w: MONEY }, manual_payments: { r: MONEY, w: MONEY }, sub_flags: { r: MONEY, w: MONEY }, js_errors: { r: DEV, w: DEV }, reschedules: { r: ACADEMIC, w: ACADEMIC }, tickets: { r: HELP, w: ACADEMIC },
    institutions: { r: ACADEMIC, w: ACADEMIC }, student_notes: { r: HELP, w: SUPER }, teacher_groups: { r: ACADEMIC, w: ACADEMIC }, teacher_flags: { r: ACADEMIC, w: ACADEMIC },
    teacher_payouts: { r: MONEY, w: MONEY }, payout_requests: { r: MONEY, w: MONEY }, holidays: { r: ACADEMIC, w: ACADEMIC }, support_tickets: { r: HELP, w: HELP },
  };
  /* page -> who may open it and what it needs ("featured" must come after "courses") */
  const COURSE_PAGE = { who: ACADEMIC, cols: ['programs', 'course_types', 'subjects', 'courses', 'course_requests', 'bundles'], teachers: true };
  const PAGES = {
    courses: COURSE_PAGE, newcourse: COURSE_PAGE, coursedit: COURSE_PAGE, programs: COURSE_PAGE, bundles: COURSE_PAGE,
    content: { who: CONTENT_R, cols: ['courses', 'announcements', 'featured'] },
    reviews: { who: ACADEMIC, cols: ['courses', 'reviews'], teachers: true },
    blog: { who: CONTENT_R, cols: ['blog_posts'] },
    website: { who: DEV, cols: ['site'] },
    settings: { who: DEV, cols: ['settings'] }, gateway: { who: DEV, cols: ['gateway'] }, badges: { who: DEV, cols: ['badges'] }, declog: { who: DEV, cols: ['history'] },
    policies: { who: DEV, cols: ['policies'] }, staff: { who: SUPER, cols: ['staff'] },
    pricing: { who: PRICE_R, cols: ['courses', 'bundles', 'coupons'], teachers: true }, referral: { who: PRICE_R, cols: ['referral'] },
    teachers: { who: ACADEMIC, cols: ['courses', 'settings', 'teacher_groups', 'teacher_flags'], teachers: true },
    errors: { who: DEV, cols: ['js_errors'] },
    students: { who: HELP, cols: ['student_notes'] }, payments: { who: MONEY, cols: ['courses', 'manual_payments', 'sub_flags'] },
    payouts: { who: MONEY, cols: ['payouts', 'teacher_payouts', 'payout_requests', 'teacher_flags'], teachers: true }, subs: { who: MONEY, cols: ['sub_flags'] },
    schedule: { who: ACADEMIC, cols: ['courses', 'reschedules'], teachers: true }, support: { who: HELP, cols: ['tickets', 'support_tickets'] },
    holidays: { who: ACADEMIC, cols: ['holidays'] },
    inst: { who: ACADEMIC, cols: ['courses', 'institutions'] }, export: { who: ALL, cols: [] },
  };
  const names = Object.keys(COLS);

  const S = { have: new Set(), srcErr: new Set(), tch: null, loading: false, err: '', errSec: '', saving: false, again: false, leaving: false, base: {}, toast: '', audit: 0, gen: 0, dirty: false, flight: [], rest: null, routing: false };
  const realToast = PX.toast;
  const secNow = () => (location.hash.match(/^#a-([a-z0-9]+)/) || [])[1] || '';
  const onAdmin = () => /^#a(-|$)/.test(location.hash);
  const handles = sec => Object.prototype.hasOwnProperty.call(PAGES, sec);
  const allowed = sec => PAGES[sec].who.includes(A.level);
  const may = (c, how) => ACCESS[c][how].includes(A.level);
  const loaded = () => S.have.size > 0;
  /* the teacher list comes from /api/admin/teachers; the accounts level gets the names only */
  const missing = sec => ({ cols: PAGES[sec].cols.filter(c => may(c, 'r') && !S.have.has(c)), teachers: !!PAGES[sec].teachers && HELP.includes(A.level) && !S.tch });
  const ready = sec => { if (!handles(sec)) return false; const m = missing(sec); return !m.cols.length && !m.teachers; };
  const active = () => !!(A.user && A.role === 'admin' && ready(secNow()));
  const redraw = () => { if (onAdmin() && PX.refresh) PX.refresh(); };

  const api = async (url, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };

  const get = async url => { const r = await api(url); if (!(r.status === 200 && r.j && r.j.ok)) throw r.status; return r.j; };

  /* forget what was loaded; the next page asks the server again */
  const reset = () => { S.have = new Set(); S.srcErr = new Set(); S.tch = null; S.base = {}; S.err = ''; S.gen++; };
  const restore = () => {
    reset(); S.leaving = false;
    if (!S.dirty) return; S.dirty = false;   /* nothing was loaded, so there is nothing to put back */
    fill(PROGRAMS, clone(BUILTIN.programs)); fill(CTYPES, clone(BUILTIN.course_types)); fill(SUBJECTS, clone(BUILTIN.subjects)); fill(COURSES, clone(BUILTIN.courses)); fill(BUNDLES, clone(BUILTIN.bundles));
    window.CH_ADMIN_REVIEWS = false; fill(REVIEWS, clone(BUILTIN.reviews)); fill(BLOG, clone(BUILTIN.posts)); fill(DB.newCourses, []); if (DB.offList) fill(DB.offList, []); fill(TEACHERS, []);
    if (DB.announcements) fill(DB.announcements, []); if (DB.blogReq) fill(DB.blogReq, []);
    if (window.CHCAT) { CHCAT.apply(true); if (CHCAT.reviews) CHCAT.reviews(); }   /* the public site shows the live catalog (courses and teachers from the database) */
    SITE.noStore = false; SITE.use(BUILTIN_SITE);
    emptyLists();
    DB.policies = clone(DEF.policies); DB.badges = []; DB.coupons = []; DB.employees = []; DB.history = [];
    Object.assign(DB.settings, { share: DEF.share, channels: clone(DEF.channels), refS: clone(DEF.refS), refT: clone(DEF.refT), refDisc: clone(DEF.refDisc) });
    PGW.hold(null); if (PX.syncCoupons) PX.syncCoupons();   /* checkout must not see coupons that only the panel knows */
    if (!onAdmin() && !S.routing && CH.rerender) CH.rerender();   /* the public page must show the built-in lists */
  };

  const rowsOf = async c => {
    const out = []; let from = 0;
    for (;;) {
      const r = await api('/api/admin/data?' + (c === 'history' ? 'history=1' : 'c=' + c + '&from=' + from));
      if (!(r.status === 200 && r.j && r.j.ok)) throw r.status;
      out.push(...r.j.rows); if (r.j.next == null) return out; from = r.j.next;
    }
  };
  /* approved teachers become the panel's mentor list (course form, course tables, payout rows).
     Only names are needed here, so always use the lightweight view=names (profiles only). The full
     applications query lives on the Teacher-applications page, which loads it on its own. */
  const loadTeachers = async () => {
    const r = await api('/api/admin/teachers?view=names');
    if (!(r.status === 200 && r.j && r.j.ok)) throw r.status;
    return r.j.teachers.rows;
  };
  const teacher = (id, name, pid, more) => ({ id, pid, email: (more && more.email) || '', joined: (more && more.joined) || '', n: { bn: name, en: name }, inst: { bn: '', en: '' }, dept: { bn: '', en: '' }, yr: { bn: '', en: '' }, subs: [], rating: 0, stu: 0, badges: {}, color: '#8C52FF', phone: (more && more.phone) || '' });

  /* real teachers first, then a placeholder for any course whose teacher is not in that list */
  const teacherList = () => {
    fill(TEACHERS, (S.tch || []).slice().reverse().map((t, i) => teacher(t.id, t.name || t.email, t.sid || 1001 + i, t)));
    COURSES.concat(DB.offList || []).map(c => c.teacher).concat((DB.newCourses || []).map(c => c.tid)).forEach(id => { if (id && !TEACHERS.some(t => t.id === id)) TEACHERS.push(teacher(id, T('(মেন্টর পাওয়া যায়নি)', '(mentor not found)'), 0)); });
  };
  const load = async sec => {
    if (S.loading) return; S.loading = true; S.err = ''; const gen = S.gen, need = missing(sec);
    try {
      /* the extra rows are a help, not a condition: if they cannot be read the page still opens and says so */
      const extra = c => (COLS[c].src ? COLS[c].src().catch(e => { if (typeof e !== 'number') console.error('admin data', e); return null; }) : null);
      /* the teacher name list is a help, not a condition: if it can't be read the page still opens (course/payout rows just miss names) */
      const [tch, srcs, ...sets] = await Promise.all([need.teachers ? loadTeachers().catch(e => { S.srcErr.add('teachers'); if (typeof e !== 'number') console.error('admin mentors', e); return null; }) : null, Promise.all(need.cols.map(extra)), ...need.cols.map(rowsOf)]);
      if (gen !== S.gen || !onAdmin()) { S.loading = false; redraw(); return; }
      /* lists that only exist for a real admin may not have been created yet: make sure each one is an array before filling it */
      ['payouts', 'tickets', 'inst', 'resched', 'tgroups', 'manualPays', 'subOrders', 'payoutReqs', 'holidays', 'stickets'].forEach(k => { if (!Array.isArray(DB[k])) DB[k] = []; });
      S.dirty = true; if (need.teachers) S.tch = tch || S.tch || [];   /* [] when the name list failed: the page still opens, it just misses names (never hangs on "loading") */
      need.cols.forEach((c, i) => { COLS[c].put(sets[i], srcs[i]); if (COLS[c].src && !srcs[i]) S.srcErr.add(c); });
      teacherList();
      /* remember how each list looks now; only later differences are sent */
      need.cols.forEach((c, i) => {
        const version = {}; sets[i].forEach(r => { version[r.id] = r.version; });
        const m = new Map();
        COLS[c].list().forEach(x => m.set(x.id, { json: JSON.stringify(x), version: version[x.id] || null }));
        S.base[c] = m; S.have.add(c);
      });
      S.audit = (DB.audit || []).length;
    } catch (e) { S.err = e === 403 ? 'forbidden' : e === 401 ? 'login' : 'load'; S.errSec = sec; if (typeof e !== 'number') console.error('admin data', e); }
    S.loading = false; redraw();
  };

  const diff = () => {
    const ops = [];
    names.filter(c => S.have.has(c) && may(c, 'w')).forEach(c => {
      const base = S.base[c], seen = new Set();
      COLS[c].list().forEach(x => {
        seen.add(x.id);
        const b = base.get(x.id);
        /* the public catalog (re-applied when the admin opens a public page) shows an uploaded picture as a short /api/public?thumb= address;
           that is not a change and must never be sent back, so it is swapped for the saved picture before comparing */
        if (x.thumb && typeof x.thumb === 'string' && x.thumb.indexOf('/api/public?thumb=') === 0) { let was = ''; try { was = b ? JSON.parse(b.json).thumb || '' : ''; } catch (e) {} x = Object.assign({}, x, { thumb: was }); }
        const json = JSON.stringify(x);
        if (b && b.json === json) return;
        ops.push({ op: b && b.version ? 'update' : 'create', c, id: x.id, data: JSON.parse(json), version: b ? b.version : null, json });
      });
      base.forEach((b, id) => { if (!seen.has(id) && COLS[c].canDelete && b.version) ops.push({ op: 'delete', c, id, version: b.version }); });
    });
    return ops;
  };

  const failText = r => (r.status === 409 && !(r.j && r.j.code === 'OVER_PAYOUT')) ? T('সেভ হয়নি: অন্য কেউ এটা আগে বদলেছেন। সর্বশেষ তথ্য দেখানো হচ্ছে।', 'Not saved: someone else changed this first. Showing the latest data.')
    : r.status === 403 ? T('সেভ হয়নি: এই কাজের অনুমতি নেই।', 'Not saved: you are not allowed to do this.')
    : r.status === 401 ? T('সেভ হয়নি: সেশন শেষ। আবার লগইন করুন।', 'Not saved: session expired. Please log in again.')
    : r.j && r.j.code === 'OVER_PAYOUT' ? T('সেভ হয়নি: বাকির বেশি পেআউট দেওয়া যায় না' + (r.j.available != null ? ' (বাকি মাত্র ৳' + r.j.available + ')' : '') + '। সর্বশেষ তথ্য দেখানো হচ্ছে।', 'Not saved: a payout cannot be more than what is due' + (r.j.available != null ? ' (only ৳' + r.j.available + ' is due)' : '') + '. Showing the latest data.')
    : r.j && r.j.code === 'NO_BALANCE' ? T('সেভ হয়নি: মেন্টরের আয়ের হিসাব এখন পড়া যায়নি। একটু পরে আবার চেষ্টা করুন।', 'Not saved: the mentor\'s earnings could not be read right now. Please try again shortly.')
    : r.j && r.j.code === 'LOCKED' ? T('সেভ হয়নি: টাকার এই রেকর্ডটি আর বদলানো যায় না।', 'Not saved: this money record can no longer be changed.')
    : r.j && r.j.code === 'BAD_DATA' && /\.size$/.test(r.j.field || '') ? T('সেভ হয়নি: ছবি ও লেখা মিলিয়ে খুব বড় হয়ে গেছে। কিছু ছবি কমান।', 'Not saved: pictures and text together are too large. Remove some pictures.')
    : r.j && r.j.code === 'BAD_DATA' ? T('সেভ হয়নি: একটি ঘরের তথ্য গ্রহণযোগ্য নয় (', 'Not saved: a field was not accepted (') + (r.j.field || '') + ')'
    : T('সেভ হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Not saved. Check your connection and try again.');

  const reasonNow = () => { const audit = DB.audit || [], r = audit.length > S.audit && audit[0] ? audit[0].reason : ''; S.audit = audit.length; return r; };
  const send = async (ops, base, reason) => {
    S.flight = ops;
    for (let i = 0; i < ops.length;) {
      const part = []; let size = 0;
      while (i < ops.length && part.length < 10 && (!part.length || size + (ops[i].json || '').length < 1500000)) { size += (ops[i].json || '').length; part.push(ops[i++]); }
      const r = await api('/api/admin/data', { ops: part.map(o => ({ op: o.op, c: o.c, id: o.id, data: o.data, version: o.version, reason })) });
      ((r.j && r.j.done) || []).forEach(d => { const o = part.find(x => x.c === d.c && x.id === d.id); if (!o) return; if (o.op === 'delete') base[o.c].delete(o.id); else base[o.c].set(o.id, { json: o.json, version: d.version }); });
      if (!(r.status === 200 && r.j && r.j.ok)) return r;
    }
    return null;
  };
  /* send what changed; the comparison is done at once, so later changes wait for the next round */
  const sync = async () => {
    if (!loaded()) return;
    if (S.saving) { S.again = true; return; }
    const ops = diff(), note = S.toast; S.toast = '';
    if (!ops.length) { if (note) realToast(note); if (S.leaving) restore(); return; }
    const reason = reasonNow(), base = S.base, gen = S.gen;
    S.saving = true; S.rest = null; realToast(T('সেভ হচ্ছে…', 'Saving…'));
    const done = send(ops, base, reason);
    if (S.leaving) restore();   /* the changes are already copied, so the public lists can go back at once */
    let bad = await done;
    while (!bad && S.rest) {   /* changes made just before leaving, sent after the first save */
      const rest = S.rest; S.rest = null;
      bad = await send(rest.ops.map(o => { const b = base[o.c].get(o.id), v = (b && b.version) || null; return Object.assign({}, o, { version: v, op: o.op === 'delete' ? 'delete' : v ? 'update' : 'create' }); }), base, rest.reason);
    }
    S.saving = false; S.flight = []; S.rest = null;
    const gone = gen !== S.gen;   /* the lists were put back while this was being sent */
    if (bad) {
      A.notify(failText(bad), true); S.again = false;
      if (!gone) restore();   /* reload: never show unsaved data as saved */
      if (onAdmin()) { if (PX.closeModal) PX.closeModal(); redraw(); }
      return;
    }
    if (S.again && !gone) { S.again = false; sync(); return; }
    S.again = false;
    realToast(T('ডেটাবেজে সেভ হয়েছে ✓', 'Saved to the database ✓'));
    if (gone) redraw(); else if (S.leaving) restore(); else if (onAdmin() && handles(secNow()) && !ready(secNow())) redraw();
  };
  /* leaving while a save is on its way: copy what is not in it yet */
  const keepRest = () => {
    const sent = o => S.flight.some(f => f.op === o.op && f.c === o.c && f.id === o.id && f.json === o.json);
    const ops = diff().filter(o => !sent(o));
    S.flight.forEach(f => { if (f.op === 'create' && COLS[f.c].canDelete && !COLS[f.c].list().some(x => x.id === f.id)) ops.push({ op: 'delete', c: f.c, id: f.id }); });
    if (ops.length) S.rest = { ops: (S.rest ? S.rest.ops : []).concat(ops), reason: reasonNow() };
  };
  let queued = false;
  const schedule = () => { if (queued) return; queued = true; setTimeout(() => { queued = false; sync(); }, 0); };

  /* on these pages "saved" is only said after the server confirms; other messages (form errors) are shown as usual */
  PX.toast = msg => { if (active()) { S.toast = msg; schedule(); } else realToast(msg); };
  ['click', 'submit', 'change'].forEach(t => window.addEventListener(t, () => { if (loaded()) schedule(); }));
  const refresh0 = PX.refresh;
  PX.refresh = (...a) => { const r = refresh0(...a); if (active()) schedule(); return r; };
  window.addEventListener('beforeunload', e => { if (S.saving) { e.preventDefault(); e.returnValue = ''; } });
  /* leaving the admin panel: save anything left, then put the built-in lists back */
  CH.beforeRoute = () => {   /* called by app.js on every page change, before the new page is drawn */
    if (onAdmin()) return;
    S.routing = true;   /* the page is about to be drawn anyway, no need to redraw it twice */
    if (!loaded()) restore();
    else { S.leaving = true; if (!S.saving) sync(); else { keepRest(); restore(); } }
    S.routing = false;
  };
  window.addEventListener('chauth', () => { if (!A.user || A.role !== 'admin') { S.saving = false; S.again = false; S.rest = null; restore(); } });

  const msg = (title, text, retry) => `<div class="card adm-msg"><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${retry ? `<p><button class="btn btn-o" type="button" data-pa="admsync">${T('আবার চেষ্টা করুন', 'Try again')}</button></p>` : ''}</div>`;
  PX.ACT.admsync = () => { S.err = ''; redraw(); };
  PX.ACT.admreload = () => { if (!S.saving) { reset(); redraw(); } };

  /* called when the admin comes to these pages from another part: load fresh */
  const enter = () => { S.leaving = false; S.shown = ''; if (!S.saving) reset(); };
  /* extra warnings for pages whose settings touch money or access */
  const NOTES = {
    teachers: ['গ্রুপ, শেয়ার % ও ব্যান চিহ্ন সেভ হয়, কিন্তু এখনো কার্যকর হয় না। অর্থাৎ ব্যান চিহ্ন দিলেও মেন্টরের অ্যাকাউন্ট বন্ধ হবে না।', 'Groups, share % and the ban mark are saved but do not take effect yet: marking a ban does not close the mentor account.'],
    students: ['নোট ও ব্লক চিহ্ন সেভ হয়, কিন্তু ব্লক চিহ্ন দিলেও স্টুডেন্টের অ্যাকাউন্ট বা ক্লাস বন্ধ হয় না। স্টুডেন্টরা নিজেরাই Google দিয়ে অ্যাকাউন্ট খোলেন।', 'Notes and the block mark are saved, but marking a block does not close the account or classes. Students create their own accounts with Google.'],
    payments: ['ম্যানুয়াল এন্ট্রি শুধু হিসাবের রেকর্ড। এতে স্টুডেন্ট কোর্সে ঢুকতে পারবে না, আর অনলাইন (EPS) অর্ডার বদলায় না।', 'A manual entry is only a record. It gives no course access and does not change online (EPS) orders.'],
    payouts: ['এখানে শুধু রেকর্ড রাখা হয়; কোনো টাকা পাঠানো হয় না। মেন্টরের আয় ও পাওনা এখনো আসল পেমেন্ট থেকে হিসাব হয় না।', 'This only keeps records; no money is sent. Mentor earnings and amounts due are not calculated from real payments yet.'],
    subs: ['তালিকাটি সফল পেমেন্ট থেকে বানানো, পরের ডিউর তারিখ আনুমানিক। রিমাইন্ডার পাঠানো এখনো চালু হয়নি, আর ব্লক চিহ্ন দিলেও ক্লাস বন্ধ হয় না।', 'This list is built from successful payments and the next due date is an estimate. Reminders are not sent yet, and a block mark does not stop classes.'],
    schedule: ['রিশিডিউল সেভ হয়, কিন্তু স্টুডেন্ট ও মেন্টর এখনো নতুন সময় দেখবেন না। তাঁদের আলাদা করে জানাতে হবে।', 'A reschedule is saved, but students and mentors do not see the new time yet. Tell them separately.'],
    support: ['ওয়েবসাইটের "যোগাযোগ" ফর্মে আসা বার্তাগুলো এখানে দেখায়। এখান থেকে কোনো উত্তর পাঠানো হয় না; ফোনে যোগাযোগ করে নোট রাখুন।', 'Messages from the website contact form show here. No reply is sent from here: contact the person by phone and keep a note.'],
    inst: ['অনুমোদন, সিট ও কোর্স সেভ হয়, কিন্তু প্রতিষ্ঠানের লগইন এখনো চালু হয়নি এবং কোনো স্টুডেন্ট কোর্স পায় না।', 'Approval, seats and courses are saved, but organisation login is not active yet and no student gets a course.'],
    settings: ['পেমেন্ট চ্যানেল ও কোম্পানি শেয়ার % এখনো চেকআউট বা পেআউটে কার্যকর হয় না। অনলাইন পেমেন্ট আগের মতোই EPS দিয়ে চলে।', 'Payment channels and the company share do not affect checkout or payouts yet. Online payment still works through EPS as before.'],
    gateway: ['এখানকার চালু/বন্ধ ও নাম সেভ হয়, কিন্তু চেকআউটে এখনো কার্যকর হয় না। অর্থাৎ বন্ধ করলেও পেমেন্ট বন্ধ হবে না।', 'The on/off switch and names are saved but do not affect checkout yet: switching it off does not stop payments.'],
    pricing: ['এখানে বানানো কুপন চেকআউটে এখনো কাজ করবে না।', 'Coupons made here do not work at checkout yet.'],
    referral: ['রেফারেল বোনাস এখনো হিসাব হয় না; স্টুডেন্ট ও মেন্টর প্যানেল যুক্ত হলে তালিকা আসবে।', 'Referral bonuses are not calculated yet; the list fills once the student and mentor panels are connected.'],
    staff: ['এটি শুধু কর্মীদের তালিকা। এখানে যোগ করলে কারও লগইন বা অ্যাডমিন অ্যাক্সেস তৈরি হয় না, আর নিষ্ক্রিয় করলে অ্যাক্সেস বন্ধ হয় না।', 'This is only a staff list. Adding someone creates no login or admin access, and deactivating does not remove access.'],
    badges: ['কে ব্যাজ অর্জন করেছেন তা স্টুডেন্ট ও মেন্টর প্যানেল যুক্ত হলে দেখা যাবে।', 'Who earned a badge will show once the student and mentor panels are connected.'],
  };
  /* draw(): the original page's body; returns HTML */
  const render = (sec, draw) => {
    if (S.shown !== sec) { S.shown = sec; if (sec === 'declog') S.have.delete('history'); }   /* the log is read again each time it is opened */
    if (!ready(sec)) {
      if (S.err && S.errSec !== sec) S.err = '';
      if (S.err) return S.err === 'forbidden' ? msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), '') : S.err === 'login' ? msg(T('সেশন শেষ', 'Session expired'), T('অনুগ্রহ করে আবার লগইন করুন।', 'Please log in again.')) : msg(T('লোড করা যায়নি', 'Could not load'), T('ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Please check your connection and try again.'), true);
      if (!S.loading && !S.saving) setTimeout(() => load(sec), 0);   /* after a save in progress, it redraws and loads */
      return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
    }
    const liveNote = sec === 'holidays' ? `<div class="alert adm-db"><div><b>${T('এখানকার পরিবর্তন ডেটাবেজে সেভ হয়', 'Changes here are saved to the database')}</b><p>${T('ছুটির দিনগুলো ওয়েবসাইটে এবং স্টুডেন্ট ও মেন্টরের ক্যালেন্ডারে দেখায়, আর এই দিনগুলোতে নতুন ক্লাস তৈরি করা যায় না।', 'Holidays show on the website and on the student and mentor calendars, and no new class can be created on these days.')}</p></div></div>` : '';
    /* what really happens to a change made on each page (kept in step with what the site reads from the database) */
    const SAVED = T('এখানকার পরিবর্তন ডেটাবেজে সেভ হয়', 'Changes here are saved to the database');
    const WHERE = {
      courses: 1, newcourse: 1, coursedit: 1, programs: 1, bundles: 1, website: 1,
      pricing: T('চালু ও অনুমোদিত কুপন চেকআউটে সাথে সাথে কাজ করে।', 'Active, approved coupons work at checkout right away.'),
      referral: T('রেফারেল ছাড় ও বোনাসের হার চেকআউটে সাথে সাথে কার্যকর হয়।', 'The referral discount and bonus rates take effect at checkout right away.'),
      policies: T('এই পলিসিগুলো স্টুডেন্ট ও মেন্টর প্যানেলের “পলিসি” পেজে দেখায়। ওয়েবসাইটের পাবলিক পলিসি পেজগুলো আলাদা।', 'These policies show on the “Policies” page of the student and mentor panels. The public policy pages of the website are separate.'),
      content: T('“ফিচার্ড কোর্স” ওয়েবসাইটে দেখায়। ঘোষণাগুলো এখনো ওয়েবসাইট বা প্যানেলে দেখায় না।', '“Featured courses” show on the website. Announcements do not show on the website or the panels yet.'),
    };
    const where = WHERE[sec] === 1 ? T('এগুলো ওয়েবসাইটে এবং স্টুডেন্ট ও মেন্টর প্যানেলে দেখায় — সাধারণত এক-দুই মিনিটের মধ্যে।', 'They show on the website and in the student and mentor panels, usually within a minute or two.') : WHERE[sec];
    const siteNote = where ? `<div class="alert adm-db"><div><b>${SAVED}</b><p>${where}</p></div></div>` : '';
    const note = liveNote || siteNote || `<div class="alert adm-db"><div><b>${T('এখানকার পরিবর্তন ডেটাবেজে সেভ হয়', 'Changes here are saved to the database')}</b><p>${T('তবে ওয়েবসাইটের পাবলিক পেজ এবং স্টুডেন্ট ও মেন্টর প্যানেলে এখনো দেখাবে না। সেটা যুক্ত করা পরের ধাপ।', 'They do not show on the public website or the student and mentor panels yet. Connecting that is a later step.')}</p></div></div>`;
    const need = sec === 'reviews' ? T('রিভিউ যোগ করতে আগে একজন মেন্টর লাগবে।', 'A review needs a mentor first.') : T('কোর্স তৈরি করতে আগে একজন মেন্টর লাগবে।', 'A course needs a mentor first.');
    const noTeacher = ['courses', 'newcourse', 'reviews'].includes(sec) && !TEACHERS.some(t => t.pid) ? `<div class="alert warn"><div><b>${T('কোনো অনুমোদিত মেন্টর নেই', 'No approved mentor yet')}</b><p>${need} <a href="#a-applications">${T('মেন্টর আবেদন খুলুন', 'Open mentor applications')}</a></p></div></div>` : '';
    const warn = NOTES[sec] ? `<div class="alert warn"><div><p><b>${T(NOTES[sec][0], NOTES[sec][1])}</b></p></div></div>` : '';
    const lost = PAGES[sec].cols.some(c => S.srcErr.has(c)) ? `<div class="alert warn"><div><b>${T('একটি তালিকা লোড করা যায়নি', 'One list could not be loaded')}</b><p>${sec === 'subs' ? T('পেমেন্টের তথ্য পড়া যায়নি।', 'The payments could not be read.') : T('ওয়েবসাইট ফর্মে আসা তথ্য পড়া যায়নি।', 'What came through the website form could not be read.')} <button class="btn btn-o btn-sm" type="button" data-pa="admreload">${T('আবার চেষ্টা করুন', 'Try again')}</button></p></div></div>` : '';
    return (sec === 'declog' || sec === 'export' ? '' : note) + warn + lost + noTeacher + draw();
  };

  PX.realAdmin = () => !!(A.user && A.role === 'admin');
  PX.adminSync = { handles, allowed, enter, render, ready, may: c => !!ACCESS[c] && may(c, 'w'), sees: c => !!ACCESS[c] && may(c, 'r') };
})();
