/* Supabase login (Google) + session. Only the display identity lives in the browser.
   Roles/permissions never come from client-side data: the role is read from the server (/api/me -> profiles.role). The browser only uses it to choose which portal to show; every protected API re-checks it. */
(function () {
  'use strict';
  const HINT = 'chaatro_auth_hint';            // display-only (name/email) so the header does not flash "Log in" on reload
  const RET = 'chaatro_return';                // where to send the user back after a Google sign-in (e.g. the course they were buying)
  const MI = 'chaatro_mentor_intent';        // set when that sign-in started on the teacher-application page; cleared once the server has noted it
  const GOFORM = 'chaatro_goform';             // set when that sign-in started on the teacher-application page
  const A = window.CHAUTH = { user: null, provisional: false, error: '', ready: null, callback: false, settled: false, role: null, level: null, roleLoaded: false, roleError: false, needProfile: false, teacherPending: false, teacherStatus: null, mentorIntent: false, bought: false };
  const RL = { student: 's', teacher: 't', admin: 'a', institution: 'i', affiliate: 'f', professional: 'p' };   /* 'f': an affiliate partner has no portal of the s/t/a/i kind; their page is #affiliate */
  /* portal letter: a teacher-applicant who is not yet approved is sent to the teacher portal (pending mode), not the student one */
  /* A teacher, and anyone whose teacher application is on file, belongs in the teacher portal. They get a student
     side ONLY if they have actually paid for a course at some point (A.bought, from /api/me) — so a teacher who was
     a student first keeps the courses they bought, while a plain teacher account has no student portal at all.
     The chosen side is remembered per account on this device.
     Default side: a teacher, or an applicant still under review, opens the teacher portal; everyone else the student one. */
  const SW = 'chaatro_view:';
  const teacherSide = () => !!(A.role === 'teacher' || (A.role === 'student' && !!A.teacherStatus));
  /* every verified (approved) mentor may switch to a student side, to buy and attend other mentors' courses; an applicant only when they have bought something */
  A.canSwitch = () => !!(A.user && A.roleLoaded && (A.role === 'teacher' || (teacherSide() && A.bought)));
  A.useSide = l => { if (!A.canSwitch() || (l !== 's' && l !== 't') || A.letter() === l) return false; try { localStorage.setItem(SW + A.user.id, l); } catch (e) {} return true; };
  A.letter = () => {
    if (!A.roleLoaded) return null;
    const base = (A.role === 'student' && A.teacherPending && A.teacherStatus !== 'rejected') ? 't' : (RL[A.role] || 's');
    if (A.canSwitch()) { let v = null; try { v = localStorage.getItem(SW + A.user.id); } catch (e) {} if (v === 's' || v === 't') return v; }
    return base;
  };
  A.switchView = () => { if (!A.canSwitch()) return A.letter(); const to = A.letter() === 't' ? 's' : 't'; try { localStorage.setItem(SW + A.user.id, to); } catch (e) {} emit(); return to; };
  /* Where this person lands after logging in. Someone who signed in from the "Become a mentor" page and has not sent the application yet
     goes back to that page (with the form in view) instead of the student portal; a student who has bought a course keeps the student side. */
  A.wantsApply = () => !!(A.user && A.roleLoaded && A.role === 'student' && A.mentorIntent && !A.teacherStatus && !A.bought);
  A.home = (land) => { if (A.roleLoaded && A.role === 'affiliate') return '#affiliate'; if (A.roleLoaded && A.role === 'professional') return '#professional';   /* like a partner, a professional has a page of their own, not an s/t/a/i portal */ if (A.wantsApply()) { if (land) { try { localStorage.setItem(GOFORM, '1'); } catch (e) {} } return '#become-teacher'; } return '#' + (A.letter() || 's') + '-home'; };
  const bn = () => { try { return window.CH && CH.lang() === 'bn'; } catch (e) { return false; } };
  const tx = (b, e) => (bn() ? b : e);
  const emit = () => { try { window.dispatchEvent(new CustomEvent('chauth')); } catch (e) {} };

  /* Did we just come back from Google? (tokens or an error arrive in the URL hash/query) */
  const raw = (location.hash || '').replace(/^#/, '') + '&' + (location.search || '').replace(/^\?/, '');
  const qp = new URLSearchParams(raw);
  A.callback = /(^|&)(access_token|refresh_token|error|error_description|error_code|code)=/.test(raw);
  A.cbError = qp.get('error_description') || qp.get('error') || '';
  /* While we are coming back from Google the page shows only "Please wait" (js/app.js asks A.pending): the library wipes the tokens
     from the address, which would otherwise make the site draw the home page and then jump on to the real destination. */
  A.pending = A.callback;
  /* leave the "Please wait" state and open `dest`; a same-address jump fires no hashchange, so draw once by hand */
  const finish = dest => {
    if (!A.pending) return; A.pending = false;
    const url = location.pathname + location.search.replace(/[?&](code|error[^&]*)=[^&]*/g, '') + dest, before = location.href;
    location.replace(url);
    if (location.href === before) window.dispatchEvent(new Event('hashchange'));
  };
  /* never leave anyone stuck on "Please wait" */
  /* Safety net only for a sign-in that is stuck. It must NOT fire while the person is typing their mobile number on this page
     (A.askingPhone): that sent slow typists to the home page instead of the page they started from, e.g. the mentor form. */
  /* A slow sign-in (the first request after a quiet spell can take many seconds) must still end on the page the person started
     from: the mentor application above all. Sending them to the home page left a mentor-to-be looking at the student side. */
  const takeRet = () => { let rt = ''; try { rt = localStorage.getItem(RET) || ''; localStorage.removeItem(RET); } catch (e) {} return rt; };
  const rescue = () => { if (!A.pending) return; if (A.askingPhone) { setTimeout(rescue, 5000); return; } finish(takeRet() || (A.user && A.roleLoaded ? A.home() : '#home')); };
  if (A.pending) setTimeout(rescue, 12000);

  /* "View as": a super admin looking at one teacher's or student's account, read-only (see api/_viewas.js).
     The pass lives in this tab only (sessionStorage) and lasts 30 minutes. While it is on, this page behaves as that person:
     their name, their role from the server, their courses. The admin's own login stays untouched underneath. */
  const VKEY = 'chaatro_viewas';
  try { const v = JSON.parse(sessionStorage.getItem(VKEY) || 'null'); if (v && v.token && v.user && v.user.id && v.exp > Date.now()) A.viewAs = v; else sessionStorage.removeItem(VKEY); } catch (e) {}
  try { const h = !A.viewAs && JSON.parse(localStorage.getItem(HINT) || 'null'); if (h && h.id) { A.user = h; A.provisional = true; } } catch (e) {}

  const mapUser = u => (u ? { id: u.id, email: u.email || '', name: (u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || (u.email || '').split('@')[0] || '', avatar: (u.user_metadata && (u.user_metadata.avatar_url || u.user_metadata.picture)) || '' } : null);
  const setUser = u => {
    const m = u && A.viewAs ? { id: A.viewAs.user.id, email: A.viewAs.user.email || '', name: A.viewAs.user.name || A.viewAs.user.email || '', avatar: '' } : mapUser(u);
    /* Only announce a REAL change: a sign-in, a sign-out, a different account, or the first settle after the
       display-only hint. supabase-js also fires onAuthStateChange on a plain token refresh — which happens on its
       own timer and whenever the browser tab regains focus. Emitting 'chauth' then makes the app re-render the whole
       portal, wiping anything the user is in the middle of typing (e.g. the teacher's course form). So a refresh of
       the same already-settled account must not emit. */
    const meaningful = (!m && !!A.user) || (m && (!A.user || A.user.id !== m.id || A.provisional));
    if (!m || !A.user || A.user.id !== m.id) { A.role = null; A.level = null; A.roleLoaded = false; A.roleError = false; A._rid = ''; } A.user = m; A.provisional = false;
    try { if (A.viewAs) { /* never remember the viewed person on this device */ } else if (m) localStorage.setItem(HINT, JSON.stringify({ id: m.id, name: m.name, email: m.email })); else localStorage.removeItem(HINT); } catch (e) {}
    if (meaningful) emit();
  };

  /* small message bar (sign-in failures etc.) */
  A.notify = (msg, bad) => {
    let el = document.getElementById('auth-msg');
    if (!el) { el = document.createElement('div'); el.id = 'auth-msg'; el.setAttribute('role', 'alert'); document.body.appendChild(el); }
    el.className = 'auth-msg ' + (bad === false ? 'ok' : 'bad'); el.innerHTML = '';
    const t = document.createElement('span'); t.textContent = msg; const x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'close'); x.onclick = () => el.remove();
    el.append(t, x); clearTimeout(A._t); A._t = setTimeout(() => el.remove(), 9000);
  };

  /* ask the server for the signed-in user's role (least privilege: any failure means 'student') */
  A.loadRole = async () => {
    const u = A.user; if (!u || A.provisional) return;
    if (A._rid === u.id) return A._rp;
    A._rid = u.id;
    return (A._rp = (async () => {
      let role = 'student', level = null, err = false, name = '', phone = '', joined = '', photo = '', locked = false;
      try {
        const tk = await A.token();
        const r = tk ? await fetch('/api/me', { headers: { Authorization: 'Bearer ' + tk }, cache: 'no-store' }) : null;
        const j = r && r.ok ? await r.json() : null;
        if (j && j.ok) { role = j.role; level = j.level || null; name = j.name || ''; phone = j.phone || ''; joined = j.joined || ''; photo = j.photo || ''; locked = !!j.photoLocked; A._g = { n: j.guardianName || '', p: j.guardianPhone || '' }; A.teacherPending = !!j.teacherPending; A.teacherStatus = j.teacherStatus || null; A.bought = !!j.bought; A.mentorIntent = !!j.mentorIntent; } else err = true;
      } catch (e) { err = true; }
      if (!A.user || A.user.id !== u.id) return;
      A.role = role; A.level = level; A.roleError = err; A.roleLoaded = true;
      /* first sign-in: tell the server where this person came from, once per account on this browser (the server only ever saves it the first time). Background; never delays sign-in. */
      (async () => { try {
        if (role === 'admin' || err || !window.MP || !MP.attribution) return;
        const at = MP.attribution(); if (!at.first && !at.last) return;
        const SENT = 'chaatro_attr_sent'; if (localStorage.getItem(SENT) === u.id) return;
        const tk3 = await A.token(), r3 = tk3 ? await fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk3, 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'attribution', attribution: at }) }) : null;
        if (r3 && r3.ok) localStorage.setItem(SENT, u.id);
      } catch (e) { /* ignore */ } })();
      /* an admin / super admin / staff account: this browser stops being measured by Meta Pixel and GA4 for good (cookie), even after sign-out */
      try { if (role === 'admin' && !err && window.MP && MP.internal) MP.internal(true); } catch (e) { /* ignore */ }
      if (A.user) { if (name) A.user.name = name; A.user.phone = phone; A.user.joined = joined; A.user.photo = photo; A.user.photoLocked = locked; A.user.guardianName = (A._g && A._g.n) || ''; A.user.guardianPhone = (A._g && A._g.p) || ''; }
      /* students and teachers must have a name + phone on file; prompt once the role is known and the lookup succeeded */
      /* The mobile number is no longer asked at sign-in. It is collected where it is needed and then kept on the account:
         in the mentor application form (api/forms.js saves it on the profile) and at the first purchase (api/eps/init.js). */
      A.needProfile = false;
      emit();
      /* signed in from the Become-a-mentor page and no application sent yet: tell the server, once, so the next login comes back here.
         Done in the background, after the page already knows the role: this extra request must never make the sign-in wait. */
      (async () => { try {
        if (!err && role === 'student' && !A.teacherStatus && localStorage.getItem(MI) === '1') {
          const tk2 = await A.token(), r2 = tk2 ? await fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk2, 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'mentor_intent' }) }) : null;
          const j2 = r2 && r2.ok ? await r2.json().catch(() => null) : null;
          if (j2 && j2.ok) { localStorage.removeItem(MI); if (j2.mentorIntent) A.mentorIntent = true; }
        } else if (!err && (role !== 'student' || A.teacherStatus)) localStorage.removeItem(MI);
      } catch (e) { /* tried again at the next sign-in */ } })();
    })());
  };

  /* save the user's own display name + phone after Google sign-in (students & mentors). Updates the in-memory user on success. */
  A.saveProfile = async (name, phone, extra) => {
    const tk = await A.token(); if (!tk) return { ok: false, code: 'NOAUTH' };
    try {
      const r = await fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ op: 'profile', name, phone }, extra || {})) });
      const j = await r.json().catch(() => null);
      if (r.ok && j && j.ok) {
        if (A.user) { A.user.name = j.name || name; A.user.phone = j.phone || phone; if (j.guardianSaved) { A.user.guardianName = j.guardianName || ''; A.user.guardianPhone = j.guardianPhone || ''; } }
        A.needProfile = false; emit();
        return { ok: true, phoneSaved: j.phoneSaved !== false, guardianSaved: j.guardianSaved };
      }
      return { ok: false, code: (j && j.code) || 'ERR' };
    } catch (e) { return { ok: false, code: 'NET' }; }
  };

  /* force a fresh role/pending lookup (e.g. right after submitting a teacher application) and re-render */
  /* the picture to show anywhere: the one the user uploaded, otherwise their Google account photo */
  A.photo = () => (A.user && (A.user.photo || A.user.avatar)) || '';
  /* save (or, with an empty string, clear) the user's own profile picture */
  A.saveAvatar = async dataUrl => {
    const tk = await A.token(); if (!tk) return { ok: false, code: 'NOAUTH' };
    try {
      const r = await fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'avatar', avatar: dataUrl || '' }) });
      const j = await r.json().catch(() => null);
      if (r.ok && j && j.ok) { if (A.user) A.user.photo = j.photo || ''; emit(); return { ok: true }; }
      return { ok: false, code: (j && j.code) || 'ERR' };
    } catch (e) { return { ok: false, code: 'NET' }; }
  };
  A.recheck = async () => { if (!A.user) return; A._rid = null; try { await A.loadRole(); } catch (e) {} };

  let client = null, loading = null;
  const load = () => loading || (loading = (async () => {
    try {
      const c = await (await fetch('/api/config', { cache: 'no-store' })).json(); window.CHCFG = c; if (!c.ok) return null;
      if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      client = window.supabase.createClient(c.url, c.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } });
      window.SB = client;
      client.auth.onAuthStateChange((ev, s) => { if (ev === 'SIGNED_OUT') setUser(null); else if (s && s.user) { setUser(s.user); setTimeout(A.loadRole, 0); try { if (window.MP) MP.registered(s.user); } catch (e) { /* ignore */ } } });
      return client;
    } catch (e) { return null; }
  })());

  /* read the session once at start-up (supabase-js parses the callback tokens first), then open the portal after a Google return */
  A.ready = (async () => {
    const sb = await load();
    if (!sb) { A.settled = true; if (A.provisional) { A.user = null; A.provisional = false; try { localStorage.removeItem(HINT); } catch (e) {} emit(); } if (A.callback) { A.notify(tx('Google লগইন এখন চালু নেই।', 'Google sign-in is not available right now.')); finish('#login'); } return null; }
    let s = null, err = '';
    try { const r = await sb.auth.getSession(); s = r.data && r.data.session; err = r.error ? r.error.message : ''; } catch (e) { err = String(e.message || e); }
    A.settled = true; setUser(s ? s.user : null);
    /* Signed in from the "Become a mentor" page: open that page at once. It needs only the login, not the role (the page redraws itself
       when the role arrives), so a slow role lookup can no longer strand the applicant on the home page or the student side. */
    if (A.callback && s && s.user) { let rt0 = ''; try { rt0 = localStorage.getItem(RET) || ''; } catch (e) {} if (/^#become/.test(rt0)) finish(takeRet()); }
    if (s && s.user) await A.loadRole();
    if (A.callback) {
      if (s && s.user) {
        /* back to the page the user started the sign-in from (a course/checkout they were buying,
           or the teacher-application form); otherwise the user's own portal home */
        let dest = A.home();
        try { const rt = localStorage.getItem(RET); if (rt) dest = rt; localStorage.removeItem(RET); } catch (e) {}
        /* no mobile number yet: ask for it here, on the "Please wait" page, and only then open the destination (the order form
           of a purchase asks for the number itself, so those pages do not wait) */
        if (A.needProfile && !/^#(checkout|bpay)/.test(dest)) {
          window.dispatchEvent(new CustomEvent('chauth'));
          A.askingPhone = true;
          await new Promise(res => { const chk = () => { if (!A.needProfile || !A.user) { window.removeEventListener('chauth', chk); res(); } }; window.addEventListener('chauth', chk); chk(); });
          A.askingPhone = false;
        }
        finish(dest);
      }
      else { A.notify(tx('Google লগইন সফল হয়নি: ', 'Google sign-in failed: ') + (A.cbError || err || tx('আবার চেষ্টা করুন।', 'please try again.')), true); finish('#login'); }
    }
    return s ? A.user : null;
  })();

  /* a fresh access token (supabase-js refreshes it if it is about to expire); null when not logged in */
  A.realToken = async () => { const sb = await load(); if (!sb) return null; try { const { data } = await sb.auth.getSession(); return data && data.session ? data.session.access_token : null; } catch (e) { return null; } };
  A.token = async () => { if (A.viewAs) return A.viewAs.token; const sb = await load(); if (!sb) return null; try { const { data } = await sb.auth.getSession(); return data && data.session ? data.session.access_token : null; } catch (e) { return null; } };

  /* the logged-in student's own PAID orders (RLS "orders read own" lets a user read only their own rows). Falls back if the new columns are not applied yet. */
  A.orders = async () => {
    if (A.viewAs) return [];   /* the page asks the database as the admin, who has no orders: the server-side pages show the viewed person's data */
    const sb = await load(); if (!sb || !A.user) return [];
    try {
      const live = window.CHCFG && CHCFG.env === 'production';   /* on the live site a sandbox (test) order is never counted as paid */
      const q = cols => { let x = sb.from('orders').select(cols).eq('status', 'SUCCESS'); if (live) x = x.eq('sandbox', false); return x.order('created_at', { ascending: true }); };
      let r = await q('txn,order_id,kind,cid,fmt,plan,amount,product,status,sandbox,created_at');
      if (r.error && live) return [];   /* fail closed on the live site */
      if (r.error) r = await q('txn,order_id,amount,product,status,created_at');
      return r.error ? [] : (r.data || []);
    } catch (e) { return []; }
  };

  /* super admin: start / stop viewing one account */
  A.startViewAs = async (uid, edit) => {   /* edit: the pass may also change that account (super admin, logged) */
    const tk = await A.realToken(); if (!tk) return { ok: false, code: 'NOAUTH' };
    try {
      const r = await fetch('/api/admin/viewas', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(edit ? { uid, edit: true } : { uid }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.ok) return { ok: false, code: (j && j.code) || 'ERR' };
      sessionStorage.setItem(VKEY, JSON.stringify({ token: j.token, exp: j.exp, user: j.user, edit: j.edit === true, by: (A.user && (A.user.name || A.user.email)) || '' }));
      location.hash = j.user.role === 'teacher' ? '#t-home' : '#s-home';
      location.reload();
      return { ok: true };
    } catch (e) { return { ok: false, code: 'NET' }; }
  };
  A.stopViewAs = async () => {
    const v = A.viewAs; try { sessionStorage.removeItem(VKEY); } catch (e) {}
    try { const tk = await A.realToken(); if (tk && v) await fetch('/api/admin/viewas', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ uid: v.user.id, exit: true }) }); } catch (e) { /* the log line on exit is best-effort */ }
    location.hash = v && v.user.role === 'teacher' ? '#a-teachers' : '#a-students';
    location.reload();
  };

  A.signOut = async () => {
    try { sessionStorage.removeItem(VKEY); } catch (e) {}
    const sb = await load();
    try { if (sb) await sb.auth.signOut(); } catch (e) { /* local session is cleared anyway */ }
    try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    setUser(null);
  };

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-google]'); if (!b) return; e.preventDefault();
    b.disabled = true;
    /* remember where to come back to: a course/checkout the user was buying, or the teacher-application
       form. From the plain login/signup page there is nothing to return to, so send them to their portal. */
    try {
      let h = location.hash || (window.CH && CH.routeHash ? CH.routeHash() : '');   /* a clean address (/course/…) counts as its #-form */
      if (/^#(login|signup)/.test(h)) { try { h = sessionStorage.getItem('chaatro_prev') || ''; } catch (e2) { h = ''; } }   /* "Log in" from the top menu: go back to the page the person was reading */
      if (/^#(course|checkout|bpay|bundle|become|teacher|courses|teachers|blog|post|demo|affiliate|professional)/.test(h)) localStorage.setItem(RET, h); else localStorage.removeItem(RET);
      /* signing in from the "Become a mentor" page means they came to apply: once back, take them to the form
         itself rather than the top of the page. Read and cleared once, by js/app.js. */
      if (/^#become/.test(h)) { localStorage.setItem(GOFORM, '1'); localStorage.setItem(MI, '1'); } else localStorage.removeItem(GOFORM);
    } catch (e2) {}
    try {
      const sb = await load();
      if (!sb) { A.notify(tx('Google লগইন এখনও চালু হয়নি।', 'Google login is not set up yet.')); return; }
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/', queryParams: { prompt: b.hasAttribute('data-google-new') ? 'select_account consent' : 'select_account' } } });   /* sign-UP button: also show Google's permission (consent) screen, so a new person sees what is shared. Log in: never. Always let the person choose the Google account: otherwise Google silently reuses the one already signed in in the browser */
      if (error) A.notify(tx('Google লগইন শুরু করা যায়নি: ', 'Could not start Google sign-in: ') + error.message);
    } catch (x) { A.notify(tx('Google লগইন শুরু করা যায়নি: ', 'Could not start Google sign-in: ') + String(x.message || x)); }
    finally { b.disabled = false; }
  });
  /* Sent to log in from the classroom page (a class, or a webinar opened from its e-mail)? Once signed in, go back to that
     class. The note is written by js/classroom.js, lives in this tab only and is good for 15 minutes. */
  const backToRoom = () => {
    try {
      if (!A.user || location.pathname === '/classroom') return;
      const v = JSON.parse(sessionStorage.getItem('chaatro_room') || 'null'); if (!v) return;
      sessionStorage.removeItem('chaatro_room');
      if (v.at > Date.now() - 15 * 60000 && /^\/classroom\?[cwd]=[A-Za-z0-9_-]{1,80}$/.test(String(v.p || ''))) location.replace(v.p);
    } catch (e) { /* stay where we are */ }
  };
  window.addEventListener('chauth', backToRoom); A.ready.then(backToRoom, () => {});
})();
