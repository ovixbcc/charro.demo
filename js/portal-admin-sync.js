/* Saves the admin pages to the database. The original panel keeps working on its in-memory lists; this file
   1) fills those lists from /api/admin/data, and 2) after every action sends only what changed back to the server.
   The public site does NOT read this data yet, so the built-in lists are put back whenever the admin leaves the panel.
   Loads before portal-admin-live.js (which asks it to draw these pages). */
(function () {
  'use strict';
  const A = window.CHAUTH, PX = window.PX; if (!A || !PX) return;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const DB = PX.DB;
  const clone = x => JSON.parse(JSON.stringify(x));
  const fill = (arr, items) => { arr.length = 0; items.forEach(x => arr.push(x)); };
  const BUILTIN = { programs: clone(PROGRAMS), course_types: clone(CTYPES), courses: clone(COURSES), bundles: clone(BUNDLES) };
  const PCOLS = ['#8C52FF', '#6B34E0', '#4A2BA8', '#241545', '#7A3FF0', '#17102B'];
  /* built-in items first (replaced by the saved version if there is one), then the added ones */
  const overlay = (base, rows) => { const saved = {}; rows.forEach(r => { saved[r.id] = r.data; }); const out = clone(base).map(x => (saved[x.id] ? Object.assign(x, clone(saved[x.id])) : x)); rows.forEach(r => { if (!base.some(x => x.id === r.id)) out.push(clone(r.data)); }); return out; };

  /* collection -> how to read it from the panel (list) and how to put saved rows into the panel (put) */
  const COLS = {
    programs: { list: () => PROGRAMS, put: rows => { fill(PROGRAMS, overlay(BUILTIN.programs, rows)); PROGRAMS.forEach((p, i) => { if (!CH.PCOLOR[p.id]) CH.PCOLOR[p.id] = PCOLS[i % PCOLS.length]; }); } },
    course_types: { list: () => CTYPES, put: rows => fill(CTYPES, overlay(BUILTIN.course_types, rows)) },
    courses: {
      list: () => COURSES.map(c => Object.assign({}, c, { state: 'live' })).concat((DB.offList || []).map(c => Object.assign({}, c, { state: 'off' }))),
      put: rows => {   /* split first, then drop the state field (the lists themselves say whether a course is on or off) */
        const on = [], off = []; rows.forEach(r => { const c = clone(r.data); (c.state === 'off' ? off : on).push(c); delete c.state; });
        DB.offList = DB.offList || []; fill(DB.offList, off); fill(COURSES, on);
      },
    },
    course_requests: { list: () => DB.newCourses, put: rows => fill(DB.newCourses, rows.map(r => clone(r.data))), canDelete: true },
    bundles: { list: () => BUNDLES, put: rows => fill(BUNDLES, rows.map(r => clone(r.data)).reverse()), canDelete: true },
  };
  const PAGES = { courses: 'courses', newcourse: 'courses', programs: 'courses', bundles: 'courses' };   /* page -> permission */
  const LEVELS = { courses: ['super', 'academic'] };
  const names = Object.keys(COLS);

  const S = { loaded: false, loading: false, err: '', saving: false, again: false, leaving: false, base: {}, toast: '', audit: 0, gen: 0, dirty: false, flight: [], rest: null, routing: false };
  const realToast = PX.toast;
  const secNow = () => (location.hash.match(/^#a-([a-z0-9]+)/) || [])[1] || '';
  const onAdmin = () => /^#a(-|$)/.test(location.hash);
  const handles = sec => Object.prototype.hasOwnProperty.call(PAGES, sec);
  const allowed = sec => LEVELS[PAGES[sec]].includes(A.level);
  const active = () => !!(S.loaded && A.user && A.role === 'admin' && handles(secNow()));
  const redraw = () => { if (onAdmin() && PX.refresh) PX.refresh(); };

  const api = async (url, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(url, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };

  const restore = () => {
    S.loaded = false; S.err = ''; S.base = {}; S.leaving = false; S.gen++;
    if (!S.dirty) return; S.dirty = false;   /* nothing was loaded, so there is nothing to put back */
    fill(PROGRAMS, clone(BUILTIN.programs)); fill(CTYPES, clone(BUILTIN.course_types)); fill(COURSES, clone(BUILTIN.courses)); fill(BUNDLES, clone(BUILTIN.bundles));
    fill(DB.newCourses, []); if (DB.offList) fill(DB.offList, []); fill(TEACHERS, []);
    if (!onAdmin() && !S.routing && CH.rerender) CH.rerender();   /* the public page must show the built-in lists */
  };

  const rowsOf = async c => {
    const out = []; let from = 0;
    for (;;) {
      const r = await api('/api/admin/data?c=' + c + '&from=' + from);
      if (!(r.status === 200 && r.j && r.j.ok)) throw r.status;
      out.push(...r.j.rows); if (r.j.next == null) return out; from = r.j.next;
    }
  };
  /* approved teachers become the panel's teacher list (course form, course tables) */
  const loadTeachers = async () => {
    const r = await api('/api/admin/teachers?page=1&size=5');
    if (!(r.status === 200 && r.j && r.j.ok)) throw r.status;
    return r.j.teachers.rows;
  };
  const teacher = (id, name, pid) => ({ id, pid, n: { bn: name, en: name }, inst: { bn: '', en: '' }, dept: { bn: '', en: '' }, yr: { bn: '', en: '' }, subs: [], rating: 0, stu: 0, badges: {}, color: '#8C52FF', phone: '' });

  const load = async () => {
    if (S.loading) return; S.loading = true; S.err = ''; const gen = S.gen;
    try {
      const [tch, ...sets] = await Promise.all([loadTeachers(), ...names.map(rowsOf)]);
      if (gen !== S.gen || !onAdmin()) { S.loading = false; redraw(); return; }
      S.dirty = true;
      fill(TEACHERS, tch.slice().reverse().map((t, i) => teacher(t.id, t.name || t.email, 1001 + i)));
      names.forEach((c, i) => COLS[c].put(sets[i]));
      /* a course may point to a teacher whose account is no longer a teacher */
      COURSES.concat(DB.offList || []).map(c => c.teacher).concat(DB.newCourses.map(c => c.tid)).forEach(id => { if (!TEACHERS.some(t => t.id === id)) TEACHERS.push(teacher(id, T('(টিচার পাওয়া যায়নি)', '(teacher not found)'), 0)); });
      names.forEach((c, i) => {
        const version = {}; sets[i].forEach(r => { version[r.id] = r.version; });
        const m = new Map();
        COLS[c].list().forEach(x => m.set(x.id, { json: JSON.stringify(x), version: version[x.id] || null }));
        S.base[c] = m;
      });
      S.audit = (DB.audit || []).length; S.loaded = true;
    } catch (e) { S.err = e === 403 ? 'forbidden' : e === 401 ? 'login' : 'load'; if (typeof e !== 'number') console.error('admin data', e); }
    S.loading = false; redraw();
  };

  const diff = () => {
    const ops = [];
    names.forEach(c => {
      const base = S.base[c], seen = new Set();
      COLS[c].list().forEach(x => {
        seen.add(x.id); const json = JSON.stringify(x), b = base.get(x.id);
        if (b && b.json === json) return;
        ops.push({ op: b && b.version ? 'update' : 'create', c, id: x.id, data: JSON.parse(json), version: b ? b.version : null, json });
      });
      base.forEach((b, id) => { if (!seen.has(id) && COLS[c].canDelete && b.version) ops.push({ op: 'delete', c, id, version: b.version }); });
    });
    return ops;
  };

  const failText = r => r.status === 409 ? T('সেভ হয়নি: অন্য কেউ এটা আগে বদলেছেন। সর্বশেষ তথ্য দেখানো হচ্ছে।', 'Not saved: someone else changed this first. Showing the latest data.')
    : r.status === 403 ? T('সেভ হয়নি: এই কাজের অনুমতি নেই।', 'Not saved: you are not allowed to do this.')
    : r.status === 401 ? T('সেভ হয়নি: সেশন শেষ। আবার লগইন করুন।', 'Not saved: session expired. Please log in again.')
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
    if (!S.loaded) return;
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
    if (gone) redraw(); else if (S.leaving) restore();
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
  ['click', 'submit', 'change'].forEach(t => window.addEventListener(t, () => { if (S.loaded) schedule(); }));
  const refresh0 = PX.refresh;
  PX.refresh = (...a) => { const r = refresh0(...a); if (active()) schedule(); return r; };
  window.addEventListener('beforeunload', e => { if (S.saving) { e.preventDefault(); e.returnValue = ''; } });
  /* leaving the admin panel: save anything left, then put the built-in lists back */
  CH.beforeRoute = () => {   /* called by app.js on every page change, before the new page is drawn */
    if (onAdmin()) return;
    S.routing = true;   /* the page is about to be drawn anyway, no need to redraw it twice */
    if (!S.loaded) restore();
    else { S.leaving = true; if (!S.saving) sync(); else { keepRest(); restore(); } }
    S.routing = false;
  };
  window.addEventListener('chauth', () => { if (!A.user || A.role !== 'admin') { S.saving = false; S.again = false; S.rest = null; restore(); } });

  const msg = (title, text, retry) => `<div class="card adm-msg"><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}${retry ? `<p><button class="btn btn-o" type="button" data-pa="admsync">${T('আবার চেষ্টা করুন', 'Try again')}</button></p>` : ''}</div>`;
  PX.ACT.admsync = () => { S.err = ''; redraw(); };

  /* called when the admin opens one of these pages */
  const enter = () => { if (!S.saving) { S.leaving = false; S.loaded = false; S.err = ''; S.gen++; } else S.leaving = false; };
  /* draw(): the original page's body; returns HTML */
  const render = (sec, draw) => {
    if (!S.loaded) {
      if (S.err) return S.err === 'forbidden' ? msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), '') : S.err === 'login' ? msg(T('সেশন শেষ', 'Session expired'), T('অনুগ্রহ করে আবার লগইন করুন।', 'Please log in again.')) : msg(T('লোড করা যায়নি', 'Could not load'), T('ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Please check your connection and try again.'), true);
      if (!S.loading && !S.saving) setTimeout(load, 0);   /* after a save in progress, it redraws and loads */
      return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
    }
    const note = `<div class="alert adm-db"><div><b>${T('এখানকার পরিবর্তন ডেটাবেজে সেভ হয়', 'Changes here are saved to the database')}</b><p>${T('তবে ওয়েবসাইটের পাবলিক পেজে এখনো দেখাবে না। সেটা যুক্ত করা পরের ধাপ।', 'They do not show on the public website yet. Connecting that is a later step.')}</p></div></div>`;
    const noTeacher = (sec === 'courses' || sec === 'newcourse') && !TEACHERS.some(t => t.pid) ? `<div class="alert warn"><div><b>${T('কোনো অনুমোদিত টিচার নেই', 'No approved teacher yet')}</b><p>${T('কোর্স তৈরি করতে আগে একজন টিচার লাগবে।', 'A course needs a teacher first.')} <a href="#a-applications">${T('টিচার আবেদন খুলুন', 'Open teacher applications')}</a></p></div></div>` : '';
    return note + noTeacher + draw();
  };

  PX.adminSync = { handles, allowed, enter, render, ready: sec => S.loaded && handles(sec) };
})();
