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
    if (!quiet && window.CHAUTH && CHAUTH.role === 'admin') return;   /* the admin panel is using these lists for its own data */
    overlay(PROGRAMS, pub.programs); overlay(CTYPES, pub.ctypes); if (typeof SUBJECTS !== 'undefined') overlay(SUBJECTS, pub.subjects);
    const have = new Set(pub.courses.map(c => c.id)), extraC = mine.courses.filter(c => !have.has(c.id));
    const seen = new Set(pub.teachers.map(t => t.id)), extraT = mine.teachers.filter(t => !seen.has(t.id)).map(t => Object.assign({}, t, { off: true }));
    fill(TEACHERS, pub.teachers.concat(extraT)); fill(COURSES, pub.courses.concat(extraC)); fill(BUNDLES, pub.bundles);
    /* the usable coupons the checkout can honour (the server is still the authority on the final discount) */
    if (typeof COUPONS !== 'undefined') { Object.keys(COUPONS).forEach(k => delete COUPONS[k]); (pub.coupons || []).forEach(c => { if (c && c.code) COUPONS[c.code] = c; }); }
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
    try { const j = await get(); pub = { courses: j.courses || [], teachers: j.teachers || [], bundles: j.bundles || [], programs: j.programs || [], ctypes: j.ctypes || [], subjects: j.subjects || [], coupons: j.coupons || [] }; apply(); }
    catch (e) { /* stay empty */ }
    resolveReady();
  };
  /* the student's own paid courses (needs the login token) */
  let mineKey = '';
  const loadMine = async () => {
    const A = window.CHAUTH; if (A && A.role === 'admin') return; if (!A || !A.user || A.provisional || !A.token) { if (mine.courses.length) { mine = { courses: [], teachers: [], notices: [] }; apply(); } mineKey = ''; return; }
    try {
      const tk = await A.token(); if (!tk) return;
      const j = await get(tk), m = j.mine || { courses: [], teachers: [] }, key = A.user.id + ':' + m.courses.map(c => c.id).join(',');
      if (key === mineKey) return; mineKey = key; mine = { courses: m.courses || [], teachers: m.teachers || [], notices: m.notices || [] };
      if (!pub) pub = { courses: j.courses || [], teachers: j.teachers || [], bundles: j.bundles || [], programs: j.programs || [], ctypes: j.ctypes || [], subjects: j.subjects || [], coupons: j.coupons || [] };
      apply();
    } catch (e) { /* the public catalog is still shown */ }
  };
  /* the public, server-approved coupon list (never touched by the admin panel's own coupon sync), so the checkout can
     always validate a code — even for a signed-in admin, where the shared COUPONS map gets cleared by the panel. */
  const couponOf = code => { const k = String(code || '').trim().toUpperCase(); return ((pub && pub.coupons) || []).find(c => c && c.code === k) || null; };
  window.CHCAT = { ready: Promise.race([ready, new Promise(r => setTimeout(r, 3000))]), hooks, apply, reloadMine: loadMine, loaded: () => !!pub, notices: () => mine.notices || [], coupon: couponOf };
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
