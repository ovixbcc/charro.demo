/* Loads the live catalog from /api/catalog (courses saved by the admin panel + their approved teachers' public facts)
   into the website's lists COURSES, TEACHERS, BUNDLES (and the program and class-type lists), so the public pages show them.
   - The first page is drawn after the catalog has arrived (or after 3 seconds, so a slow server never blocks the site).
   - A logged-in student also gets the courses they have PAID for, even if the admin switched them off later (marked "off": never listed publicly).
   - If the server is not reachable the lists stay empty and the site shows "Courses coming soon". Nothing is invented. */
(function () {
  'use strict';
  const hooks = [];
  let drawn = false, pub = null, mine = { courses: [], teachers: [], notices: [] }, resolveReady;
  const ready = new Promise(r => { resolveReady = r; });
  const fill = (arr, items) => { arr.length = 0; items.forEach(x => arr.push(x)); };
  const overlay = (arr, items) => (items || []).forEach(x => { const o = arr.find(y => y.id === x.id); if (o) Object.assign(o, x); else arr.push(x); });
  /* quiet = called by the admin panel when it leaves: put the public lists back without drawing the page again */
  const apply = quiet => {
    if (!pub) return;
    /* inside the admin panel (#a-...) these lists hold the panel's own data, so the public catalog is not laid over them there.
       On a public page an admin sees the saved catalog like everyone else. (This used to be skipped for an admin on every page:
       when the login was recognised before the catalog arrived, the home page stayed on "Courses coming soon".) */
    if (!quiet && window.CHAUTH && CHAUTH.role === 'admin' && /^#a(-|$)/.test(location.hash)) return;
    overlay(PROGRAMS, pub.programs); for (let i = PROGRAMS.length - 1; i >= 0; i--) if (!(PROGRAMS[i].en || PROGRAMS[i].bn)) PROGRAMS.splice(i, 1); overlay(CTYPES, pub.ctypes); if (typeof SUBJECTS !== 'undefined') overlay(SUBJECTS, pub.subjects);
    const have = new Set(pub.courses.concat(pub.sections || []).map(c => c.id)), extraC = mine.courses.filter(c => !have.has(c.id));
    const seen = new Set(pub.teachers.map(t => t.id)), extraT = mine.teachers.filter(t => !seen.has(t.id)).map(t => Object.assign({}, t, { off: true }));
    fill(TEACHERS, pub.teachers.concat(extraT)); fill(COURSES, pub.courses.concat(extraC)); fill(SECS, pub.sections || []); fill(BUNDLES, pub.bundles);
    /* the usable coupons the checkout can honour (the server is still the authority on the final discount) */
    hooks.forEach(h => { try { h(); } catch (e) { /* a hook must never stop the site */ } });
    const el = document.activeElement, typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
    if (!quiet && drawn && !typing && window.CH && CH.rerender) CH.rerender();
  };
  const get = async token => {
    const r = await fetch('/api/catalog', { headers: token ? { Authorization: 'Bearer ' + token } : {}, cache: token ? 'no-store' : 'default' });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json(); if (!j || !j.ok) throw new Error('bad');
    return j;
  };
  const loadPublic = async () => {
    try { const j = await get(); pub = { courses: j.courses || [], sections: j.sections || [], teachers: j.teachers || [], bundles: j.bundles || [], programs: j.programs || [], ctypes: j.ctypes || [], subjects: j.subjects || [], coupons: j.coupons || [] }; apply(); }
    catch (e) {
      /* one bad answer or a dropped connection must not leave the site saying "Courses coming soon" until a reload: try again a few times */
      tries++; if (tries <= 3) setTimeout(loadPublic, tries * 2000);
    }
    resolveReady();
  };
  let tries = 0;
  /* the student's own paid courses (needs the login token) */
  let mineKey = '';
  const loadMine = async () => {
    const A = window.CHAUTH; if (A && A.role === 'admin') return; if (!A || !A.user || A.provisional || !A.token) { if (mine.courses.length) { mine = { courses: [], teachers: [], notices: [] }; apply(); } mineKey = ''; return; }
    try {
      const tk = await A.token(); if (!tk) return;
      const j = await get(tk), m = j.mine || { courses: [], teachers: [] }, key = A.user.id + ':' + m.courses.map(c => c.id).join(',');
      if (key === mineKey) return; mineKey = key; mine = { courses: m.courses || [], teachers: m.teachers || [], notices: m.notices || [] };
      if (!pub) pub = { courses: j.courses || [], sections: j.sections || [], teachers: j.teachers || [], bundles: j.bundles || [], programs: j.programs || [], ctypes: j.ctypes || [], subjects: j.subjects || [] };
      apply();
    } catch (e) { /* the public catalog is still shown */ }
  };
  /* Coupons. The browser is never given the list of codes; it asks the server about the one code the buyer typed and
     remembers the answer, so the price on screen can show the discount. The charged amount is always worked out on
     the server again when the payment starts. */
  /* the newest student reviews, for the home page carousel. Loaded on its own so the rest of the catalog is not
     held up by it, and a failure here simply leaves the section out. */
  let revs = null;
  /* while the admin's Reviews page holds the saved list (CH_ADMIN_REVIEWS), the public list must not be laid over it:
     the panel would read that as a change and save it */
  const applyReviews = () => {
    if (!revs || window.CH_ADMIN_REVIEWS || typeof REVIEWS === 'undefined') return;
    REVIEWS.length = 0;
    revs.forEach(x => REVIEWS.push({ rating: x.rating, text: { bn: x.text, en: x.text }, name: { bn: x.name, en: x.name }, from: { bn: x.from || '', en: x.from || '' }, course: x.course, teacher: x.teacher, photo: /^(https:\/\/[a-z0-9-]+\.googleusercontent\.com\/|\/api\/public\?(avatar=|thumb=reviews\.))/i.test(x.photo || '') ? x.photo : '' }));
  };
  const loadReviews = async () => {
    if (typeof REVIEWS === 'undefined') return;
    try {
      const r = await fetch('/api/public?reviews=1', { cache: 'default' });
      if (!r.ok) return;
      const j = await r.json();
      if (!j || !j.ok || !Array.isArray(j.reviews) || !j.reviews.length) return;
      revs = j.reviews; applyReviews();
      if (window.CH && CH.rerender && /^#?(home)?$/.test(location.hash)) CH.rerender();
    } catch (e) { /* the home page works without the reviews */ }
  };
  loadReviews();

  const CPC = {};
  const ck = (code, o) => String(code || '').trim().toUpperCase() + '|' + ((o && o.bid) ? 'b:' + o.bid : (o && o.cid) || '');
  const checkCoupon = async (code, o) => {
    const k = ck(code, o); if (k in CPC) return CPC[k];
    const c = String(code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{2,40}$/.test(c)) { CPC[k] = null; return null; }
    try {
      const u = '/api/catalog?coupon=' + encodeURIComponent(c) + ((o && o.bid) ? '&bid=' + encodeURIComponent(o.bid) : '&cid=' + encodeURIComponent((o && o.cid) || ''));
      const r = await fetch(u, { cache: 'no-store' }); const j = await r.json();
      CPC[k] = (j && j.ok && j.valid) ? { code: j.code, type: j.type, v: j.v, bn: j.bn || '', en: j.en || '' } : null;
    } catch (e) { CPC[k] = null; }
    return CPC[k];
  };
  const couponOf = (code, o) => CPC[ck(code, o)] || null;   /* what the server already said about this code */
  window.CHCAT = { reviews: applyReviews, ready: Promise.race([ready, new Promise(r => setTimeout(r, 3000))]), hooks, apply, reloadMine: loadMine, loaded: () => !!pub, notices: () => mine.notices || [], coupon: couponOf, checkCoupon };
  window.CHCAT.ready.then(() => { drawn = true; });
  loadPublic();
  window.addEventListener('chauth', loadMine);
  if (window.CHAUTH && CHAUTH.ready) CHAUTH.ready.then(loadMine);
  /* An admin viewing a PUBLIC page should also see the SAVED catalog (program thumbnails, live courses, etc.), not the
     built-in sample. The overlay is normally skipped for admins so the admin panel can use these lists for its own
     editing; here we re-apply it (without a redraw — the page is about to render anyway) only when they are NOT inside
     the admin panel (#a-...). */
  window.addEventListener('hashchange', () => { if (pub && window.CHAUTH && CHAUTH.role === 'admin' && !/^#a(-|$)/.test(location.hash)) apply(true); });
})();
