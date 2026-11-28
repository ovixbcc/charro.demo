/* Admin panel for a REAL admin (server-verified role, see CHAUTH.role): shows real registered students and real teacher applications.
   Data comes only from /api/admin/* (the server checks the token and the role: 401 not logged in, 403 not an allowed admin).
   Nothing here reads the sample data in PX.DB. Hiding things in the browser is only a convenience; the server decides. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = x => (window.CH ? CH.num(x) : String(x));
  const money = x => (window.CH ? CH.money(x) : '৳' + x);
  const chip = (t, k) => `<span class="chip-s ${k || ''}">${esc(t)}</span>`;
  const bn = () => CH.lang() === 'bn';
  const dt = s => { if (!s) return '—'; const d = new Date(s); if (isNaN(d)) return esc(s); return esc(d.toLocaleString(bn() ? 'bn-BD' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })); };
  const dd = s => { if (!s) return '—'; const d = new Date(s); if (isNaN(d)) return esc(s); return esc(d.toLocaleDateString(bn() ? 'bn-BD' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' })); };

  /* which admin levels may see which part: mirrors the server (api/admin/*) */
  const CAN = { students: ['super', 'accounts', 'academic'], teachers: ['super', 'academic'] };
  const can = k => CAN[k].includes(A.level);

  const S = { students: { q: '', page: 1, size: 20, data: null, loading: false, err: '', open: {} }, teachers: { page: 1, size: 20, data: null, loading: false, err: '', open: {} } };

  const api = async path => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    try { const r = await fetch(path, { headers: { Authorization: 'Bearer ' + tk }, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };
  const errOf = st => (st === 403 ? 'forbidden' : st === 401 ? 'login' : 'load');

  const load = async k => {
    const s = S[k]; if (s.loading) return; s.loading = true; s.err = '';
    const qs = k === 'students' ? '?page=' + s.page + '&size=' + s.size + (s.q ? '&q=' + encodeURIComponent(s.q) : '') : '?page=' + s.page + '&size=' + s.size;
    const r = await api('/api/admin/' + k + qs);
    s.loading = false;
    if (r.status === 200 && r.j && r.j.ok) s.data = r.j; else { s.data = null; s.err = errOf(r.status); }
    if (/^#a-/.test(location.hash) && PX.refresh) PX.refresh();
  };

  /* ---------- views ---------- */
  const msg = (title, text, retry) => `<div class="card adm-msg"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${retry ? `<p><button class="btn btn-o" type="button" data-ad="retry" data-k="${retry}">${T('আবার চেষ্টা করুন', 'Try again')}</button></p>` : ''}</div>`;
  const errView = (k, s) => s.err === 'forbidden' ? msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), T('আপনার অ্যাডমিন স্তর এটা দেখার অনুমতি দেয় না।', 'Your admin level is not allowed to see this.'))
    : s.err === 'login' ? msg(T('সেশন শেষ', 'Session expired'), T('অনুগ্রহ করে আবার লগইন করুন।', 'Please log in again.'))
    : msg(T('লোড করা যায়নি', 'Could not load'), T('ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Please check your connection and try again.'), k);

  const pager = (k, d) => {
    const pages = Math.max(1, Math.ceil(d.total / d.size)); if (pages <= 1) return '';
    return `<div class="adm-pager"><button class="btn btn-o btn-sm" type="button" data-ad="page" data-k="${k}" data-p="${d.page - 1}" ${d.page <= 1 ? 'disabled' : ''}>‹ ${T('আগের', 'Prev')}</button><span>${T('পৃষ্ঠা', 'Page')} ${num(d.page)} / ${num(pages)}</span><button class="btn btn-o btn-sm" type="button" data-ad="page" data-k="${k}" data-p="${d.page + 1}" ${d.page >= pages ? 'disabled' : ''}>${T('পরের', 'Next')} ›</button></div>`;
  };

  const stChip = s => ({ SUCCESS: chip(T('সফল', 'Paid'), 'ok'), PENDING: chip(T('অপেক্ষমাণ', 'Pending'), 'warn'), FAILED: chip(T('ব্যর্থ', 'Failed'), 'bad'), CANCEL: chip(T('বাতিল', 'Cancelled'), 'bad'), UNKNOWN: chip(T('অজানা', 'Unknown'), '') }[s] || chip(s || '—'));
  const modeChip = sb => (sb ? chip(T('স্যান্ডবক্স (পরীক্ষা)', 'Sandbox (test)'), 'warn') : chip(T('লাইভ', 'Live'), 'ok'));

  const ordersTbl = os => os.length ? `<div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('কোর্স / পণ্য', 'Course / item')}</th><th>${T('পরিমাণ', 'Amount')}</th><th>${T('অবস্থা', 'Status')}</th><th>${T('ধরন', 'Mode')}</th><th>${T('তারিখ', 'Date')}</th></tr></thead><tbody>${os.map(o => `<tr><td>${esc(o.product || o.cid || '—')}<small>${esc(o.txn || '')}${o.kind ? ' · ' + esc(o.kind) : ''}</small></td><td>${money(o.amount)}</td><td>${stChip(o.status)}</td><td>${modeChip(o.sandbox)}</td><td>${dt(o.at)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="mute">${T('এই স্টুডেন্টের কোনো অর্ডার নেই।', 'This student has no orders.')}</p>`;

  const studentsView = () => {
    const s = S.students; if (!can('students')) return msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), T('আপনার অ্যাডমিন স্তর এটা দেখার অনুমতি দেয় না।', 'Your admin level is not allowed to see this.'));
    if (!s.data && !s.err && !s.loading) setTimeout(() => load('students'), 0);
    const d = s.data;
    const bar = `<form class="adm-bar" data-ad="search" data-k="students" role="search"><input type="search" name="q" value="${esc(s.q)}" placeholder="${T('নাম বা ইমেইল দিয়ে খুঁজুন', 'Search by name or email')}" maxlength="60" aria-label="${T('খুঁজুন', 'Search')}"><button class="btn btn-p btn-sm" type="submit">${T('খুঁজুন', 'Search')}</button>${s.q ? `<button class="btn btn-o btn-sm" type="button" data-ad="clear">${T('মুছুন', 'Clear')}</button>` : ''}${d ? `<span class="adm-count">${T('মোট স্টুডেন্ট', 'Total students')}: <b>${num(d.total)}</b></span>` : ''}</form>`;
    if (s.err) return bar + errView('students', s);
    if (!d) return bar + `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
    if (!d.students.length) return bar + msg(s.q ? T('কোনো স্টুডেন্ট মেলেনি', 'No students match') : T('এখনও কোনো স্টুডেন্ট নিবন্ধন করেননি', 'No students have registered yet'), s.q ? T('অন্য নাম বা ইমেইল দিয়ে চেষ্টা করুন।', 'Try a different name or email.') : '');
    const rows = d.students.map(u => {
      const open = !!s.open[u.id], paid = u.orders.filter(o => o.status === 'SUCCESS').length;
      return `<tr><td><b>${esc(u.name || '—')}</b></td><td>${esc(u.email || '—')}</td><td>${chip(u.role === 'student' ? T('স্টুডেন্ট', 'Student') : u.role)}</td><td>${dd(u.joined)}</td><td><button class="btn btn-o btn-sm" type="button" data-ad="toggle" data-k="students" data-id="${esc(u.id)}" aria-expanded="${open}">${num(u.orders.length)} ${T('অর্ডার', 'orders')}${paid ? ' · ' + num(paid) + ' ' + T('সফল', 'paid') : ''} ${open ? '▴' : '▾'}</button></td></tr>${open ? `<tr class="adm-sub"><td colspan="5">${ordersTbl(u.orders)}</td></tr>` : ''}`;
    }).join('');
    return bar + `<div class="card"><div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('নাম', 'Name')}</th><th>${T('ইমেইল', 'Email')}</th><th>${T('ভূমিকা', 'Role')}</th><th>${T('যোগ দিয়েছেন', 'Joined')}</th><th>${T('অর্ডার', 'Orders')}</th></tr></thead><tbody>${rows}</tbody></table></div>${pager('students', d)}</div>`;
  };

  const subj = id => { try { const x = SUBJECTS.find(y => y.id === id); return x ? (bn() ? x.bn : x.en) : id; } catch (e) { return id; } };
  const prog = id => { try { const x = PROGRAMS.find(y => y.id === id); return x ? (bn() ? x.s.bn : x.s.en) : id; } catch (e) { return id; } };
  const stat = v => ({ student: T('শিক্ষার্থী', 'Student'), faculty: T('শিক্ষক / ফ্যাকাল্টি', 'Faculty'), grad: T('স্নাতক / গ্র্যাজুয়েট', 'Graduate') }[v] || v || '—');
  const revChip = r => ({ pending: chip(T('অপেক্ষমাণ', 'Pending'), 'warn'), approved: chip(T('অনুমোদিত', 'Approved'), 'ok'), rejected: chip(T('বাতিল', 'Rejected'), 'bad') }[r] || chip(r || '—'));
  const FL = { cv: T('সিভি', 'CV'), idDoc: T('পরিচয়পত্র', 'ID document'), certs: T('সার্টিফিকেট', 'Certificate'), photo: T('ছবি', 'Photo') };
  const kv = (k, v) => `<div><dt>${k}</dt><dd>${v == null || v === '' ? '—' : v}</dd></div>`;
  const kb = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

  const appCard = a => {
    const open = !!S.teachers.open[a.id];
    const head = `<div class="adm-app-h"><div><b>${esc(a.name)}</b><small>${esc(a.ref)} · ${esc(a.email)} · ${dt(a.at)}</small></div><div class="adm-app-r">${revChip(a.review)}<button class="btn btn-o btn-sm" type="button" data-ad="toggle" data-k="teachers" data-id="${esc(a.id)}" aria-expanded="${open}">${open ? T('লুকান', 'Hide') : T('বিস্তারিত', 'Details')} ${open ? '▴' : '▾'}</button></div></div>`;
    if (!open) return `<div class="card adm-app">${head}</div>`;
    const files = a.files.length ? a.files.map(f => `<li><span><b>${esc(FL[f.key] || f.key)}</b> · ${esc(f.name)} <small>${kb(f.size)}</small></span><button class="btn btn-o btn-sm" type="button" data-ad="file" data-path="${esc(f.path)}">${T('খুলুন', 'Open')}</button></li>`).join('') : `<li class="mute">${T('কোনো ফাইল নেই', 'No files')}</li>`;
    return `<div class="card adm-app">${head}<dl class="adm-kv">${kv(T('আবেদন নম্বর', 'Application ID'), esc(a.ref))}${kv(T('নাম', 'Full name'), esc(a.name))}${kv(T('মোবাইল', 'Mobile'), esc(a.phone))}${kv(T('ইমেইল', 'Email'), esc(a.email))}${kv(T('জেলা', 'District'), esc(a.district))}${kv(T('প্রতিষ্ঠান', 'Institution'), esc(a.institution))}${kv(T('বিভাগ', 'Department'), esc(a.dept))}${kv(T('অবস্থা (শিক্ষা)', 'Status'), esc(stat(a.status)))}${kv(T('বর্ষ / সাল', 'Year'), esc(a.year))}${kv(T('বিষয়', 'Subjects'), esc((a.subjects || []).map(subj).join(', ')))}${kv(T('প্রোগ্রাম', 'Programs'), esc((a.programs || []).map(prog).join(', ')))}${kv(T('ক্লাসের ধরন', 'Class formats'), esc((a.formats || []).join(', ')))}${kv(T('অভিজ্ঞতা (বছর)', 'Experience (years)'), a.experience == null ? '' : num(a.experience))}${kv(T('ভিডিও লিংক', 'Video link'), a.video ? `<a href="${esc(a.video)}" target="_blank" rel="noopener noreferrer">${esc(a.video)}</a>` : '')}${kv(T('রেফারেল কোড', 'Referral code'), esc(a.referral))}${kv(T('জমার সময়', 'Submitted'), dt(a.at))}${kv(T('অবস্থা', 'Review status'), revChip(a.review))}</dl><h4>${T('পরিচিতি', 'Bio')}</h4><p class="adm-bio">${esc(a.bio)}</p><h4>${T('ফাইল (৬০ সেকেন্ডের লিংক)', 'Files (60-second links)')}</h4><ul class="adm-files">${files}</ul></div>`;
  };

  const teachersView = () => {
    const s = S.teachers; if (!can('teachers')) return msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), T('আপনার অ্যাডমিন স্তর এটা দেখার অনুমতি দেয় না।', 'Your admin level is not allowed to see this.'));
    if (!s.data && !s.err && !s.loading) setTimeout(() => load('teachers'), 0);
    if (s.err) return errView('teachers', s);
    const d = s.data; if (!d) return `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
    const apps = d.applications.rows.length ? d.applications.rows.map(appCard).join('') + pager('teachers', { page: d.page, size: d.size, total: d.applications.total }) : msg(T('এখনও কোনো টিচার আবেদন আসেনি', 'No teacher applications yet'), T('"টিচার হন" ফর্মে কেউ আবেদন করলে এখানে দেখা যাবে।', 'Applications submitted through the "Become a teacher" form will appear here.'));
    const tch = d.teachers.rows.length ? `<div class="card"><div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('নাম', 'Name')}</th><th>${T('ইমেইল', 'Email')}</th><th>${T('যোগ দিয়েছেন', 'Joined')}</th></tr></thead><tbody>${d.teachers.rows.map(t => `<tr><td><b>${esc(t.name || '—')}</b></td><td>${esc(t.email)}</td><td>${dd(t.joined)}</td></tr>`).join('')}</tbody></table></div></div>` : msg(T('এখনও কোনো অনুমোদিত টিচার নেই', 'No approved teachers yet'), T('অনুমোদনের সুবিধা পরের ধাপে আসবে।', 'Approval will be added in the next phase.'));
    return `<div class="adm-bar"><span class="adm-count">${T('মোট আবেদন', 'Total applications')}: <b>${num(d.applications.total)}</b> · ${T('অনুমোদিত টিচার', 'Approved teachers')}: <b>${num(d.teachers.total)}</b></span></div><h3 class="adm-h">${T('টিচার আবেদন', 'Teacher applications')}</h3>${apps}<h3 class="adm-h">${T('অনুমোদিত টিচার', 'Approved teachers')}</h3>${tch}`;
  };

  /* ---------- shell (same look as the other portals) ---------- */
  const NAV = () => [{ k: 'students', i: 'users', l: T('স্টুডেন্টস', 'Students'), ok: can('students') }, { k: 'teachers', i: 'award', l: T('টিচার আবেদন', 'Teacher applications'), ok: can('teachers') }];
  PX.adminLive = sec => {
    const nav = NAV(), first = (nav.find(x => x.ok) || nav[0]).k;
    const cur = nav.find(x => x.k === sec) || nav.find(x => x.k === first);
    const body = cur.k === 'students' ? studentsView() : teachersView();
    const lv = { super: T('সুপার অ্যাডমিন', 'Super admin'), accounts: T('অ্যাকাউন্টস', 'Accounts'), academic: T('একাডেমিক', 'Academic'), dev: T('ডেভেলপমেন্ট', 'Development') }[A.level] || '';
    return `<div class="pt pt-a"><aside class="pt-side ${PX.S.side ? 'open' : ''}" id="pt-side">
      <a class="pt-logo" href="#home"><img src="img/logo.png" alt="Chaatro.com" width="400" height="120"></a>
      <div class="pt-role">${T('অ্যাডমিন প্যানেল', 'Admin panel')}${lv ? ' · ' + esc(lv) : ''}</div>
      <nav aria-label="admin">${nav.map(x => `<a href="#a-${x.k}" ${x === cur ? 'aria-current="page"' : ''}>${CH.ic(x.i)}<span>${esc(x.l)}</span></a>`).join('')}</nav>
      <div class="pt-foot"><a href="#home">${T('সাইটে ফিরুন', 'Back to site')}</a><a href="#home" data-act="logout">${T('লগআউট', 'Log out')}</a></div></aside>
      <div class="pt-main"><header class="pt-top"><button class="burger pt-burger" data-pa="side" aria-label="menu">${CH.ic('menu')}</button><h1>${esc(cur.l)}</h1><div class="pt-tools"><span class="mute sm">${esc(A.user.email || '')}</span></div></header>
      <div class="pt-body">${body}</div></div>${PX.S.side ? '<div class="pt-scrim" data-pa="side"></div>' : ''}</div>`;
  };

  /* ---------- events ---------- */
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-ad=search]'); if (!f) return; e.preventDefault(); e.stopPropagation();
    const s = S.students; s.q = String(f.elements.q.value || '').trim().slice(0, 60); s.page = 1; s.data = null; s.err = ''; s.open = {}; PX.refresh();
  }, true);
  document.addEventListener('click', async e => {
    if (e.target.closest('.pt-a .pt-side nav a')) PX.S.side = false;   /* phones: close the menu after choosing a page */
    const b = e.target.closest('[data-ad]'); if (!b || b.tagName === 'FORM') return;
    const a = b.dataset.ad, k = b.dataset.k, s = S[k];
    if (a === 'clear') { S.students.q = ''; S.students.page = 1; S.students.data = null; S.students.open = {}; PX.refresh(); }
    else if (a === 'retry') { s.data = null; s.err = ''; PX.refresh(); }
    else if (a === 'page') { const p = parseInt(b.dataset.p, 10); if (p >= 1) { s.page = p; s.data = null; s.open = {}; PX.refresh(); window.scrollTo(0, 0); } }
    else if (a === 'toggle') { s.open[b.dataset.id] = !s.open[b.dataset.id]; PX.refresh(); }
    else if (a === 'file') {
      const w = window.open('', '_blank');   /* opened first so the browser does not block the pop-up */
      const r = await api('/api/admin/file?path=' + encodeURIComponent(b.dataset.path));
      if (r.status === 200 && r.j && r.j.ok && w) { w.opener = null; w.location = r.j.url; }
      else { if (w) w.close(); A.notify(r.status === 403 ? T('এই ফাইল দেখার অনুমতি নেই।', 'You are not allowed to open this file.') : T('ফাইল খোলা যায়নি। আবার চেষ্টা করুন।', 'Could not open the file. Please try again.')); }
    }
  });
  /* sign-out or user change: drop everything that was loaded */
  window.addEventListener('chauth', () => { if (!A.user || A.role !== 'admin') { ['students', 'teachers'].forEach(k => { S[k].data = null; S[k].err = ''; S[k].open = {}; S[k].page = 1; }); S.students.q = ''; } });
})();
