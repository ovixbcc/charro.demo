/* Admin panel for a REAL admin (server-verified role, see CHAUTH.role). It has the full menu of the original panel.
   LIVE pages show real data from /api/admin/* only (the server checks the token and the role: 401 not logged in, 403 not an allowed admin).
   Every other page shows the original layout with the sample data removed and all controls switched off ("not active yet"),
   so nothing looks saved when it is not. Hiding things in the browser is only a convenience; the server decides. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !window.PX) return;
  const fullView = PX.view;   /* the original panel's renderer (this file loads before portal-auth.js wraps it) */
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = x => (window.CH ? CH.num(x) : String(x));
  const money = x => (window.CH ? CH.money(x) : '৳' + x);
  const chip = (t, k) => `<span class="chip-s ${k || ''}">${esc(t)}</span>`;
  const bn = () => CH.lang() === 'bn';
  const dt = s => { if (!s) return '—'; const d = new Date(s); if (isNaN(d)) return esc(s); return esc(d.toLocaleString(bn() ? 'bn-BD' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })); };
  const dd = s => { if (!s) return '—'; const d = new Date(s); if (isNaN(d)) return esc(s); return esc(d.toLocaleDateString(bn() ? 'bn-BD' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' })); };

  /* which admin levels may see which part: mirrors the server (api/admin/*) */
  const ALL = ['super', 'accounts', 'academic', 'dev'];
  const VRS = { bangla: ['বাংলা ভার্সন', 'Bangla version'], english: ['ইংলিশ ভার্সন', 'English version'], em: ['ইংলিশ মিডিয়াম', 'English medium'], medium: ['ইংলিশ মিডিয়াম', 'English medium'] };
  const vrs = k => (VRS[k] ? T(VRS[k][0], VRS[k][1]) : k);
  const CAN = { home: ALL, profile: ALL, analytics: ALL, classes: ['super', 'academic'], students: ['super', 'accounts', 'academic'], applications: ['super', 'academic'], demo: ['super', 'academic'], affiliates: ['super', 'accounts'], professionals: ['super', 'academic'], webinars: ['super', 'academic'], video: ['super', 'academic'], payments: ['super', 'accounts'] };
  const can = k => CAN[k].includes(A.level);
  const LIVE = Object.keys(CAN);

  const S = { students: { status: 'all', q: '', course: '', sec: '', from: '', to: '', page: 1, size: 10, data: null, loading: false, err: '', open: {} }, teachers: { status: 'all', q: '', from: '', to: '', page: 1, size: 10, data: null, loading: false, err: '', open: {} },
    payments: { status: 'all', cid: '', tid: '', plan: '', fac: null, facLoading: false, q: '', from: '', to: '', page: 1, size: 10, data: null, loading: false, err: '' }, summary: { data: null, loading: false, err: '' },
    crev: { status: 'pending', data: null, loading: false, err: '', needsSql: false } };
  const reset = k => { S[k].data = null; S[k].err = ''; };

  const api = async (path, body) => {
    const tk = await A.token(); if (!tk) return { status: 401, j: null };
    const h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
    try { const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' }); let j = null; try { j = await r.json(); } catch (e) {} return { status: r.status, j }; }
    catch (e) { return { status: 0, j: null }; }
  };
  const errOf = st => (st === 403 ? 'forbidden' : st === 401 ? 'login' : 'load');

  const load = async k => {
    const s = S[k]; if (s.loading) return; s.loading = true; s.err = '';
    const paged = '?page=' + s.page + '&size=' + s.size;
    const find = (s.q ? '&q=' + encodeURIComponent(s.q) : '') + (s.from ? '&from=' + s.from : '') + (s.to ? '&to=' + s.to : '') + (s.source ? '&source=' + encodeURIComponent(s.source) : '') + (k === 'students' ? (s.status === 'enrolled' ? '&enrolled=yes' : s.status === 'not' ? '&enrolled=no' : '') + (s.course ? '&course=' + encodeURIComponent(s.course) : '') + (s.sec ? '&sec=' + encodeURIComponent(s.sec) : '') : '');
    const url = k === 'students' ? 'students' + paged + find : k === 'payments' ? 'orders' + paged + '&status=' + s.status + (s.cid ? '&cid=' + encodeURIComponent(s.cid) : '') + (s.tid ? '&tid=' + encodeURIComponent(s.tid) : '') + (s.plan ? '&plan=' + encodeURIComponent(s.plan) : '') + find : k === 'summary' ? 'orders?view=summary' : 'teachers' + paged + find + (s.status && s.status !== 'all' ? '&status=' + s.status : '');
    const r = await api('/api/admin/' + url);
    s.loading = false;
    if (r.status === 200 && r.j && r.j.ok) s.data = r.j; else { s.data = null; s.err = errOf(r.status); }
    if (/^#a-/.test(location.hash) && PX.refresh) PX.refresh();
  };

  /* ---------- views ---------- */
  const msg = (title, text, retry) => `<div class="card adm-msg"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}${retry ? `<p><button class="btn btn-o" type="button" data-ad="retry" data-k="${retry}">${T('আবার চেষ্টা করুন', 'Try again')}</button></p>` : ''}</div>`;
  const errView = (k, s) => s.err === 'forbidden' ? msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), T('আপনার অ্যাডমিন স্তর এটা দেখার অনুমতি দেয় না।', 'Your admin level is not allowed to see this.'))
    : s.err === 'login' ? msg(T('সেশন শেষ', 'Session expired'), T('অনুগ্রহ করে আবার লগইন করুন।', 'Please log in again.'))
    : msg(T('লোড করা যায়নি', 'Could not load'), T('ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Please check your connection and try again.'), k);

  /* the search / date-range / rows-a-page bar above a list the server pages for us */
  const bar = (k, ph, count, countLabel) => { const s = S[k]; return PX.ui.filterBar({ k, ph, f: s, count, countLabel, act: 'find', max: PX.realDate() }); };

  const pager = (k, d) => {
    const pages = Math.max(1, Math.ceil(d.total / d.size)); if (pages <= 1) return '';
    return `<div class="adm-pager"><button class="btn btn-o btn-sm" type="button" data-ad="page" data-k="${k}" data-p="${d.page - 1}" ${d.page <= 1 ? 'disabled' : ''}>‹ ${T('আগের', 'Prev')}</button><span>${T('পৃষ্ঠা', 'Page')} ${num(d.page)} / ${num(pages)}</span><button class="btn btn-o btn-sm" type="button" data-ad="page" data-k="${k}" data-p="${d.page + 1}" ${d.page >= pages ? 'disabled' : ''}>${T('পরের', 'Next')} ›</button></div>`;
  };

  const stChip = s => ({ REFUNDED: chip(T('রিফান্ড করা', 'Refunded'), 'bad'), SUCCESS: chip(T('সফল', 'Paid'), 'ok'), PENDING: chip(T('অপেক্ষমাণ', 'Pending'), 'warn'), FAILED: chip(T('ব্যর্থ', 'Failed'), 'bad'), CANCEL: chip(T('বাতিল', 'Cancelled'), 'bad'), UNKNOWN: chip(T('অজানা', 'Unknown'), '') }[s] || chip(s || '—'));
  const modeChip = sb => (sb ? chip(T('স্যান্ডবক্স (পরীক্ষা)', 'Sandbox (test)'), 'warn') : chip(T('লাইভ', 'Live'), 'ok'));

  const ordersTbl = os => os.length ? `<div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('কোর্স / পণ্য', 'Course / item')}</th><th>${T('পরিমাণ', 'Amount')}</th><th>${T('অবস্থা', 'Status')}</th><th>${T('ধরন', 'Mode')}</th><th>${T('তারিখ', 'Date')}</th></tr></thead><tbody>${os.map(o => `<tr><td>${esc(o.product || o.cid || '—')}<small>${esc(o.txn || '')}${o.kind ? ' · ' + esc(o.kind) : ''}</small></td><td>${money(o.amount)}</td><td>${stChip(o.status)}</td><td>${modeChip(o.sandbox)}</td><td>${dt(o.at)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="mute">${T('এই স্টুডেন্টের কোনো অর্ডার নেই।', 'This student has no orders.')}</p>`;

  /* where people came from: the choices of the Source filters (matched on the last touch; see server/attribution.js) */
  const SRC = () => [['direct', 'Direct'], ['facebook ad', 'Facebook ad'], ['google ad', 'Google ad'], ['facebook', 'facebook (utm)'], ['instagram', 'instagram (utm)'], ['google', 'google (utm)'], ['youtube', 'youtube (utm)'], ['tiktok', 'tiktok (utm)'], ['whatsapp', 'whatsapp (utm)'], ['email', 'email (utm)']];
  const studentsView = () => {
    const s = S.students; if (!can('students')) return msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), T('আপনার অ্যাডমিন স্তর এটা দেখার অনুমতি দেয় না।', 'Your admin level is not allowed to see this.'));
    if (!s.data && !s.err && !s.loading) setTimeout(() => load('students'), 0);
    const d = s.data;
    const cs = COURSES || [], roots = cs.filter(c => !c.parent), cname = c => esc(c.title && typeof c.title === 'object' ? (bn() ? (c.title.bn || c.title.en) : (c.title.en || c.title.bn)) : String(c.title || c.id));
    const secs = s.course ? [{ id: s.course, no: 1 }].concat(cs.filter(c => c.parent === s.course).map(c => ({ id: c.id, no: c.secNo || 2 }))).sort((a, b) => a.no - b.no) : [];
    const op = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${l}</option>`;
    const filt = `<div class="tfl"><label>${T('কোর্স', 'Course')}<select data-adf="course">${op('', T('সব কোর্স', 'All courses'), s.course)}${roots.map(c => op(c.id, cname(c), s.course)).join('')}</select></label><label>${T('সেকশন', 'Section')}<select data-adf="sec"${s.course ? '' : ' disabled'}>${op('', T('সব সেকশন', 'All sections'), s.sec)}${secs.map(x => op(x.id, T('সেকশন', 'Section') + ' ' + num(x.no), s.sec)).join('')}</select></label></div>`;
    const srcSel = `<div class="tfl"><label>${T('সোর্স', 'Source')}<select data-adf="source" data-k="students">${op('', T('সব সোর্স', 'All sources'), s.source || '')}${SRC().map(x => op(x[0], esc(x[1]), s.source || '')).join('')}</select></label></div>`;
    const stTabs = `<div class="ptabs" role="tablist">${[['all', T('সব', 'All')], ['enrolled', T('এনরোল্ড (কোর্সে আছে)', 'Enrolled')], ['not', T('নট এনরোল্ড', 'Not enrolled')]].map(x => `<button type="button" role="tab" aria-selected="${(s.status || 'all') === x[0]}" data-ad="filter" data-k="students" data-v="${x[0]}">${x[1]}</button>`).join('')}</div><p class="mute" style="margin:.2rem 0 .6rem">${T('এনরোল্ড = অন্তত একটা কোর্সে সফল অর্ডার আছে (ফ্রি কোর্সও গোনা হয়)। নট এনরোল্ড = সাইন-আপ করেছে, কোনো কোর্সে ঢোকেনি।', 'Enrolled = has at least one successful course order (free courses count). Not enrolled = signed up but is in no course.')}</p>`;
    const bars = stTabs + filt + srcSel + bar('students', T('স্টুডেন্ট আইডি, নাম, ফোন বা ইমেইল', 'Student id, name, phone or e-mail'), d ? d.total : null, T('মোট স্টুডেন্ট', 'Total students'));
    if (s.err) return bars + errView('students', s);
    if (!d) return bars + `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
    if (!d.students.length) return bars + msg(s.q || s.from || s.to || s.course || (s.status && s.status !== 'all') ? T('কোনো স্টুডেন্ট মেলেনি', 'No students match') : T('এখনও কোনো স্টুডেন্ট নিবন্ধন করেননি', 'No students have registered yet'), s.q || s.from || s.to || s.course ? T('অন্য আইডি, নাম, ফোন বা অন্য তারিখ দিয়ে চেষ্টা করুন।', 'Try another id, name, phone or a different date.') : '');
    const SN = PX.DB.stuNotes || {};
    const rows = d.students.map(u => {
      const fx = SN[u.id] || {}, paid = u.orders.filter(o => o.status === 'SUCCESS').length;
      return `<tr><td><b>${esc(u.name || '—')}</b>${fx.blocked ? ' ' + chip(T('ব্লকড', 'Blocked'), 'bad') : ''}${u.sid ? `<small class="adm-sm">${T('আইডি', 'ID')} #${num(u.sid)}</small>` : ''}</td><td>${esc(fx.phone || u.phone || '—')}</td><td>${esc(u.email || '—')}</td><td>${dd(u.joined)}</td><td>${esc(u.source || 'Direct')}</td><td>${num(u.orders.length)}${paid ? ' · ' + num(paid) + ' ' + T('সফল', 'paid') : ''}</td><td><button class="btn btn-o btn-sm" type="button" data-ad="stuview" data-id="${esc(u.id)}">${T('ভিউ', 'View')}</button> ${PX.mailBtn(u.id, u.name, u.email)} ${PX.viewAsBtn(u.id, 'student')}</td></tr>`;
    }).join('');
    return bars + `<div class="card"><div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('নাম', 'Name')}</th><th>${T('ফোন', 'Phone')}</th><th>${T('ইমেইল', 'Email')}</th><th>${T('যোগ দিয়েছেন', 'Joined')}</th><th>${T('সোর্স', 'Source')}</th><th>${T('অর্ডার', 'Orders')}</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${pager('students', d)}</div>`;
  };
  /* student profile: full details + purchase/payment/enrollment history + editable admin notes with an update remark */
  const stuProfile = id => {
    const d = S.students.data; if (!d) return;
    const u = d.students.find(x => x.id === id); if (!u) return;
    const fx = (PX.DB.stuNotes || {})[u.id] || {}, paid = u.orders.filter(o => o.status === 'SUCCESS');
    const editable = !!(PX.adminSync && PX.adminSync.may('student_notes'));
    const kvs = `<dl class="prof-kv">${u.sid ? kv(T('স্টুডেন্ট আইডি', 'Student ID'), '#' + num(u.sid)) : ''}${kv(T('নাম', 'Name'), esc(u.name || '—'))}${kv(T('ফোন', 'Phone'), esc(u.phone || fx.phone || '—'))}${kv(T('ইমেইল', 'Email'), esc(u.email || '—'))}${kv(T('যোগ দিয়েছেন', 'Joined'), dd(u.joined))}${kv(T('স্ট্যাটাস', 'Status'), fx.blocked ? chip(T('ব্লকড', 'Blocked'), 'bad') : chip(T('সক্রিয়', 'Active'), 'ok'))}</dl>`;
    const enroll = paid.length ? `<ul class="prof-enr">${paid.map(o => `<li><b>${esc(o.product || o.cid || '—')}</b> <small>${[o.fmt, o.plan, dt(o.at)].filter(Boolean).map(esc).join(' · ')}</small></li>`).join('')}</ul>` : `<p class="mute">${T('কোনো এনরোলমেন্ট নেই।', 'No enrollments.')}</p>`;
    const remarks = (fx.remarks || []).length ? `<ul class="prof-rem">${fx.remarks.map(r => `<li><small>${esc(r.at)}</small> ${esc(r.text)}</li>`).join('')}</ul>` : `<p class="mute">${T('কোনো রিমার্ক নেই।', 'No remarks yet.')}</p>`;
    const form = editable
      ? `<form data-pf="rsn" data-id="${esc(u.id)}" data-name="${esc(u.name || u.email || '')}" class="fgrid"><div class="fld"><label class="ck"><input type="checkbox" name="blocked" value="1" ${fx.blocked ? 'checked' : ''}> ${T('এই স্টুডেন্ট ব্লক করুন', 'Block this student')}</label></div><div class="fld"><label for="rsn-note">${T('অ্যাডমিন নোট', 'Admin note')}</label><textarea id="rsn-note" name="note" rows="3">${esc(fx.note || '')}</textarea></div><div class="fld"><label for="rsn-rm">${T('আপডেট রিমার্ক (ঐচ্ছিক)', 'Update remark (optional)')}</label><input id="rsn-rm" name="remark" type="text" placeholder="${T('কী বদলালেন সংক্ষেপে', 'What changed, briefly')}"></div><div class="fld"><small class="err" role="alert"></small><button class="btn btn-p btn-sm">${T('সংরক্ষণ', 'Save')}</button></div></form>`
      : `<p class="mute">${T('আপনার লেভেলে এডিট করার অনুমতি নেই।', 'Your level cannot edit this.')}</p>${fx.note ? `<p>${esc(fx.note)}</p>` : ''}`;
    PX.modal(u.name || u.email || T('স্টুডেন্ট', 'Student'),
      (viewBtn(u.id, 'student') ? `<p class="adm-viewas">${viewBtn(u.id, 'student')}</p>` : '') + kvs + PX.acctBox(u.id) + `<h4 class="sub">${T('পারচেজ ও পেমেন্ট হিস্ট্রি', 'Purchase & payment history')}</h4>${ordersTbl(u.orders)}` +
      `<h4 class="sub">${T('এনরোলমেন্ট হিস্ট্রি', 'Enrollment history')}</h4>${enroll}` +
      `<h4 class="sub">${T('অ্যাডমিন নোট ও আপডেট', 'Admin notes & update')}</h4>${form}` +
      `<h4 class="sub">${T('রিমার্ক লগ', 'Remark log')}</h4>${remarks}`);
    PX.acctLoad(u.id);
  };

  const subj = id => { try { const x = SUBJECTS.find(y => y.id === id); return x ? (bn() ? x.bn : x.en) : id; } catch (e) { return id; } };
  const prog = id => { try { const x = PROGRAMS.find(y => y.id === id); return x ? (bn() ? x.s.bn : x.s.en) : id; } catch (e) { return id; } };
  const stat = v => ({ student: T('শিক্ষার্থী', 'Student'), faculty: T('শিক্ষক / ফ্যাকাল্টি', 'Faculty'), grad: T('স্নাতক / গ্র্যাজুয়েট', 'Graduate'), freelancer: T('ফ্রিল্যান্সার', 'Freelancer'), artist: T('আর্টিস্ট / ক্রিয়েটর', 'Artist / Creator'), musician: T('মিউজিশিয়ান', 'Musician'), entrepreneur: T('উদ্যোক্তা', 'Entrepreneur'), corporate: T('কর্পোরেট চাকরিজীবী', 'Corporate professional'), professional: T('পেশাজীবী', 'Professional'), other: T('অন্যান্য', 'Other') }[v] || v || '—');
  const revChip = r => ({ pending: chip(T('অপেক্ষমাণ', 'Pending'), 'warn'), approved: chip(T('অনুমোদিত', 'Approved'), 'ok'), rejected: chip(T('বাতিল', 'Rejected'), 'bad') }[r] || chip(r || '—'));
  const FL = { cv: T('সিভি', 'CV'), idDoc: T('পরিচয়পত্র', 'ID document'), certs: T('সার্টিফিকেট', 'Certificate'), photo: T('ছবি', 'Photo') };
  /* super admin only: open this account the way its owner sees it (read-only, 30 minutes) */
  const viewBtn = (uid, who) => (A.level === 'super' && uid ? `<button class="btn btn-p btn-sm" type="button" data-ad="viewas" data-uid="${esc(uid)}">👁 ${who === 'teacher' ? T('মেন্টর হিসেবে দেখুন', 'View as this mentor') : T('স্টুডেন্ট হিসেবে দেখুন', 'View as this student')}</button><small class="adm-sm">${T('শুধু দেখা যাবে, কিছু বদলানো যাবে না। ৩০ মিনিট পর নিজে বের হবে।', 'Read-only. Ends by itself after 30 minutes.')}</small>` : '');
  /* the short version for table rows (Mentors CRM, Students CRM): the same button, no explanation line */
  PX.viewAsBtn = (uid, who) => (A.level === 'super' && uid ? `<button class="btn btn-p btn-sm" type="button" data-ad="viewas" data-uid="${esc(uid)}" title="${T('শুধু দেখা, ৩০ মিনিট', 'Read-only, 30 minutes')}">👁 ${who === 'teacher' ? T('মেন্টর হিসেবে দেখুন', 'View as mentor') : T('স্টুডেন্ট হিসেবে দেখুন', 'View as student')}</button>${who === 'teacher' ? ` <button class="btn btn-o btn-sm va-edit" type="button" data-ad="viewas" data-edit="1" data-uid="${esc(uid)}" title="${T('এই মেন্টরের হয়ে পরিবর্তন করা যাবে, ৩০ মিনিট। প্রতিটি পরিবর্তন লগে লেখা থাকে।', 'You can change things in this mentor\'s account for 30 minutes. Every change is logged.')}">✎ ${T('মেন্টর হিসেবে এডিট করুন', 'Edit as mentor')}</button>` : ''}` : '');
  const kv = (k, v) => `<div><dt>${k}</dt><dd>${v == null || v === '' ? '—' : v}</dd></div>`;

  /* ---------- an account's phone number and picture, corrected by an admin ----------
     The owner of an account cannot change a phone number once it is on file, and a verified mentor cannot change the picture:
     a Super or Academic admin can, here, from the "Open" / "View" box of the Mentors and Students pages (server/admin/account.js). */
  const UUIDX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const acctMay = () => A.role === 'admin' && ['super', 'academic'].includes(A.level);
  PX.acctBox = id => !UUIDX.test(String(id)) || !acctMay() ? '' : `<div class="acct-box" data-acct="${esc(id)}" style="border:1px solid #e7defc;background:#faf7ff;border-radius:12px;padding:.9rem;margin:.6rem 0">
      <h4 class="sub" style="margin-top:0">${A.level === 'super' ? T('নাম, ফোন ও ছবি (শুধু অ্যাডমিন বদলাতে পারেন)', 'Name, phone & photo (only an admin can change these)') : T('ফোন ও ছবি (শুধু অ্যাডমিন বদলাতে পারেন)', 'Phone & photo (only an admin can change these)')}</h4>
      ${A.level === 'super' ? `<div style="margin:0 0 .8rem"><label for="acct-nm-${esc(id)}">${T('নাম', 'Name')}</label>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap"><input id="acct-nm-${esc(id)}" type="text" maxlength="80" autocomplete="off" data-acct-name placeholder="${T('লোড হচ্ছে…', 'Loading…')}" style="flex:1;min-width:180px" disabled>
          <button class="btn btn-p btn-sm" type="button" data-pa="acctname" data-id="${esc(id)}" disabled>${T('নাম সেভ করুন', 'Save name')}</button></div>
          <small class="mute">${T('শুধু সুপার অ্যাডমিন নাম বদলাতে পারেন। মেন্টরের ক্ষেত্রে এই নামই সাইটে দেখায়; বদল দেখাতে কয়েক মিনিট লাগতে পারে।', 'Only a Super admin can change a name. For a mentor this is the name shown on the site; a change can take a few minutes to show.')}</small></div>` : ''}
      <div style="display:flex;gap:1rem;align-items:flex-start;flex-wrap:wrap">
        <div><div class="ph-prev" data-acct-ph><span>…</span></div>
          <label class="btn btn-o btn-sm" style="margin-top:.5rem;cursor:pointer">${T('ছবি বদলান', 'Change photo')}<input type="file" accept="image/png,image/jpeg,image/webp" data-pc="acctphoto" data-id="${esc(id)}" hidden></label></div>
        <div style="flex:1;min-width:220px"><label for="acct-ph-${esc(id)}">${T('ফোন নম্বর', 'Phone number')}</label>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap"><input id="acct-ph-${esc(id)}" type="text" inputmode="tel" data-acct-phone placeholder="${T('লোড হচ্ছে…', 'Loading…')}" style="flex:1;min-width:150px" disabled>
          <button class="btn btn-p btn-sm" type="button" data-pa="acctphone" data-id="${esc(id)}" disabled>${T('ফোন সেভ করুন', 'Save phone')}</button></div>
          <small class="mute" data-acct-src></small><small class="err" role="alert" data-acct-msg style="display:block"></small></div>
      </div></div>`;
  const acctEl = id => document.querySelector('.acct-box[data-acct="' + String(id).replace(/[^0-9a-f-]/gi, '') + '"]');
  const acctMsg = (box, text, good) => { const m = box && box.querySelector('[data-acct-msg]'); if (m) { m.textContent = text || ''; m.style.color = good ? '#157347' : ''; } };
  const acctPic = (box, url) => { const p = box && box.querySelector('[data-acct-ph]'); if (!p) return; p.innerHTML = ''; if (url && /^(https:\/\/|data:image\/)/.test(url)) { const im = document.createElement('img'); im.alt = ''; im.src = url; p.appendChild(im); } else { const s = document.createElement('span'); s.textContent = '?'; p.appendChild(s); } };
  const acctErr = c => c === 'BAD_PHONE' ? T('সঠিক ফোন নম্বর দিন (যেমন 01XXXXXXXXX, বা দেশের কোডসহ +...)', 'Enter a valid phone number (e.g. 01XXXXXXXXX, or +country code)') : c === 'BAD_IMAGE' ? T('ছবিটি নেওয়া যায়নি; অন্য ছবি দিন', 'That picture could not be used; try another') : c === 'NOT_EDITABLE' ? T('এই অ্যাকাউন্ট এখান থেকে বদলানো যায় না', 'This account cannot be changed here') : c === 'FORBIDDEN' || c === 'LEVEL' ? T('আপনার লেভেলে এই অনুমতি নেই', 'Your level cannot do this') : T('সেভ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.');
  PX.acctLoad = async id => { const box = acctEl(id); if (!box) return;
    const r = await api('/api/admin/account?id=' + encodeURIComponent(id)); const b2 = acctEl(id); if (!b2) return;
    const inp = b2.querySelector('[data-acct-phone]'), btn = b2.querySelector('[data-pa="acctphone"]');
    if (!r.j || !r.j.ok) { inp.placeholder = ''; acctMsg(b2, T('তথ্য আনা যায়নি', 'Could not load the details')); return; }
    inp.disabled = false; btn.disabled = false; inp.placeholder = '01XXXXXXXXX'; inp.value = r.j.phone || ''; acctPic(b2, r.j.photo);
    const nm = b2.querySelector('[data-acct-name]'), nb = b2.querySelector('[data-pa="acctname"]'); if (nm && nb) { nm.disabled = false; nb.disabled = false; nm.placeholder = ''; nm.value = r.j.name || ''; }
    const src = b2.querySelector('[data-acct-src]'); if (src) src.textContent = r.j.phoneFrom === 'application' ? T('এই নম্বরটি মেন্টর আবেদন থেকে নেওয়া; সেভ করলে অ্যাকাউন্টে বসবে।', 'This number comes from the mentor application; saving puts it on the account.') : !r.j.phone ? T('এই অ্যাকাউন্টে কোনো ফোন নম্বর নেই।', 'No phone number on this account yet.') : '';
  };
  /* keep the lists on screen in step with what was just saved, without a reload */
  const acctSync = (id, phone) => { const t = (typeof TEACHERS !== 'undefined' ? TEACHERS : []).find(x => x.id === id); if (t) t.phone = phone; const d = S.students && S.students.data; const u = d && d.students.find(x => x.id === id); if (u) u.phone = phone; };
  /* a Super admin corrects a mentor's or a student's name */
  PX.ACT.acctname = async a => { const id = a.dataset.id, box = acctEl(id); if (!box) return; const inp = box.querySelector('[data-acct-name]');
    a.disabled = true; acctMsg(box, ''); const r = await api('/api/admin/account', { id, name: inp.value }); a.disabled = false;
    if (!r.j || !r.j.ok) { acctMsg(box, r.j && r.j.code === 'BAD_NAME' ? T('সঠিক নাম দিন (২ থেকে ৮০ অক্ষর)', 'Enter a proper name (2 to 80 characters)') : r.j && r.j.code === 'FORBIDDEN' ? T('শুধু সুপার অ্যাডমিন নাম বদলাতে পারেন', 'Only a Super admin can change a name') : acctErr(r.j && r.j.code)); return; }
    inp.value = r.j.name;
    /* the lists and the open box show the new name without a reload */
    const t = (typeof TEACHERS !== 'undefined' ? TEACHERS : []).find(x => x.id === id); if (t) t.name = r.j.name; const d = S.students && S.students.data; const u = d && d.students.find(x => x.id === id); if (u) u.name = r.j.name;
    document.querySelectorAll('#pmodal .prof-kv > div').forEach(dv => { const k = dv.querySelector('dt'), v = dv.querySelector('dd'); if (k && v && /^(Name|নাম)$/.test(k.textContent.trim())) v.textContent = r.j.name; });
    acctMsg(box, T('নাম সেভ হয়েছে।', 'Name saved.'), true); };
  PX.ACT.acctphone = async a => { const id = a.dataset.id, box = acctEl(id); if (!box) return; const inp = box.querySelector('[data-acct-phone]');
    a.disabled = true; acctMsg(box, ''); const r = await api('/api/admin/account', { id, phone: inp.value }); a.disabled = false;
    if (!r.j || !r.j.ok) { acctMsg(box, acctErr(r.j && r.j.code)); return; }
    inp.value = r.j.phone; acctSync(id, r.j.phone); document.querySelectorAll('#pmodal .prof-kv > div').forEach(d => { const k = d.querySelector('dt'), v = d.querySelector('dd'); if (k && v && /^(Phone|ফোন)$/.test(k.textContent.trim())) v.textContent = r.j.phone; });   /* the line above the box shows the new number too */ const src = box.querySelector('[data-acct-src]'); if (src) src.textContent = ''; acctMsg(box, T('ফোন নম্বর সেভ হয়েছে', 'Phone number saved'), true); };
  PX.CHG.acctphoto = el => { const id = el.dataset.id, box = acctEl(id), f = el.files && el.files[0]; if (!box || !f) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type) || f.size > 5 * 1048576) { el.value = ''; acctMsg(box, T('৫ এমবির মধ্যে JPG/PNG/WebP ছবি দিন', 'Choose a JPG/PNG/WebP under 5 MB')); return; }
    acctMsg(box, T('আপলোড হচ্ছে…', 'Uploading…'), true);
    PX.shrink(f, { side: 480, limit: 220000 }).then(async url => { const r = await api('/api/admin/account', { id, avatar: url }); el.value = ''; const b2 = acctEl(id); if (!b2) return;
      if (!r.j || !r.j.ok) { acctMsg(b2, acctErr(r.j && r.j.code)); return; }
      acctPic(b2, url); acctMsg(b2, T('ছবি সেভ হয়েছে। সাইটে দেখাতে কয়েক মিনিট লাগতে পারে।', 'Photo saved. It can take a few minutes to show on the site.'), true);
    }, () => { el.value = ''; acctMsg(box, T('ছবিটি পড়া যায়নি; অন্য ছবি দিন', 'Could not read this image; choose another')); }); };
  const kb = n => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

  /* ---------- write to one student or mentor ----------
     An "Email" button on every row of the Mentors CRM, the Not applied yet tab and the Students CRM. Super and Academic admins only.
     The browser sends the account id, never an address: the server reads the address from the account (server/admin/email.js). */
  const MB = { id: '', files: [], key: '', busy: false };
  const MB_MAX_FILES = 3, MB_MAX_BYTES = 3000000, MB_EXT = /\.(pdf|png|jpe?g|webp|docx?|xlsx?)$/i;
  const mbKey = () => { const a = new Uint8Array(12); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => { a[i] = Math.floor(Math.random() * 256); }); return Array.from(a, x => x.toString(16).padStart(2, '0')).join(''); };
  PX.mailBtn = (id, name, email) => (acctMay() && UUIDX.test(String(id)) && email ? `<button class="btn btn-o btn-sm" type="button" data-pa="mailopen" data-id="${esc(id)}" data-name="${esc(name || '')}" data-email="${esc(email)}" title="${T('এই ব্যক্তিকে ইমেইল পাঠান', 'Send this person an e-mail')}">✉ ${T('ইমেইল', 'Email')}</button>` : '');
  const mbEl = () => document.querySelector('.mail-box');
  const mbMsg = (text, good) => { const m = mbEl() && mbEl().querySelector('[data-mb-msg]'); if (m) { m.textContent = text || ''; m.style.color = good ? '#157347' : ''; } };
  const mbList = () => { const el = mbEl() && mbEl().querySelector('[data-mb-files]'); if (!el) return; const tot = MB.files.reduce((a, f) => a + f.size, 0);
    el.innerHTML = MB.files.map((f, i) => `<div style="display:flex;gap:.5rem;align-items:center"><span>📎 ${esc(f.name)} <small class="mute">${kb(f.size)}</small></span><button class="btn btn-o btn-sm" type="button" data-pa="mailrm" data-i="${i}" aria-label="${T('ফাইল সরান', 'Remove file')}">×</button></div>`).join('') + (MB.files.length ? `<small class="mute">${T('মোট', 'Total')} ${kb(tot)} / 3 MB</small>` : '');
    const add = mbEl().querySelector('[data-mb-add]'); if (add) add.style.display = MB.files.length >= MB_MAX_FILES ? 'none' : ''; };
  const mbErr = c => ({ BAD_SUBJECT: T('বিষয় ২ থেকে ১৫০ অক্ষরের মধ্যে লিখুন', 'Write a subject of 2 to 150 characters'), BAD_MESSAGE: T('বার্তা ২ থেকে ৫০০০ অক্ষরের মধ্যে লিখুন', 'Write a message of 2 to 5000 characters'),
    TOO_MANY_FILES: T('সর্বোচ্চ ৩টি ফাইল', 'At most 3 files'), FILES_TOO_BIG: T('ফাইল মিলিয়ে ৩ এমবির বেশি হয়েছে', 'The files together are over 3 MB'), BAD_FILE_TYPE: T('শুধু PDF, ছবি, Word বা Excel ফাইল চলবে', 'Only PDF, picture, Word or Excel files are allowed'), BAD_FILE: T('একটি ফাইল পড়া যায়নি', 'A file could not be read'),
    MAIL_OFF: T('ইমেইল পাঠানোর সেবা এই সাইটে চালু নেই', 'Sending e-mail is not switched on for this site'), NO_EMAIL: T('এই অ্যাকাউন্টে সঠিক ইমেইল নেই', 'This account has no valid e-mail address'), NOT_EDITABLE: T('এই অ্যাকাউন্টে এখান থেকে মেইল পাঠানো যায় না', 'You cannot e-mail this account from here'),
    FORBIDDEN: T('আপনার লেভেলে এই অনুমতি নেই', 'Your level cannot do this'), SEND_FAILED: T('মেইল পাঠানো যায়নি। আবার চেষ্টা করুন।', 'The e-mail could not be sent. Please try again.') }[c] || T('পাঠানো যায়নি। আবার চেষ্টা করুন।', 'Could not send. Please try again.'));
  PX.ACT.mailopen = a => {
    if (!acctMay()) return;
    MB.id = a.dataset.id; MB.files = []; MB.key = mbKey(); MB.busy = false;
    PX.modal(T('ইমেইল পাঠান', 'Send an e-mail'), `<div class="mail-box fgrid">
      <p style="margin:0"><b>${esc(a.dataset.name || '—')}</b><br><small class="mute">${esc(a.dataset.email)}</small></p>
      <div class="fld"><label for="mb-sub">${T('বিষয় (Subject)', 'Subject')}</label><input id="mb-sub" type="text" maxlength="150" data-mb-sub autocomplete="off"></div>
      <div class="fld"><label for="mb-msg">${T('বার্তা', 'Message')}</label><textarea id="mb-msg" rows="9" maxlength="5000" data-mb-msg-in placeholder="${T('সাদা লেখা। লাইন ভেঙে লিখতে পারবেন, লিংক বসালে ক্লিক করা যাবে।', 'Plain text. Line breaks are kept and web links become clickable.')}"></textarea></div>
      <div class="fld"><div data-mb-files style="display:grid;gap:.35rem"></div>
        <label class="btn btn-o btn-sm" data-mb-add style="cursor:pointer;width:max-content">📎 ${T('ফাইল যুক্ত করুন', 'Attach a file')}<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx" data-pc="mailfile" hidden></label>
        <small class="mute">${T('সর্বোচ্চ ৩টি ফাইল, মোট ৩ এমবি। PDF, ছবি, Word বা Excel। বড় ফাইল হলে Google Drive লিংক বার্তায় দিন।', 'Up to 3 files, 3 MB together. PDF, picture, Word or Excel. For anything bigger, put a Google Drive link in the message.')}</small></div>
      <div class="fld"><small class="err" role="alert" data-mb-msg style="display:block"></small>
        <button class="btn btn-p" type="button" data-pa="mailsend">${T('পাঠান', 'Send')}</button>
        <small class="mute" style="display:block;margin-top:.4rem">${T('উত্তর আপনার নিজের ইমেইলে আসবে। পাঠানো মেইল সিদ্ধান্তের লগে থাকবে।', 'Replies come to your own e-mail. Each sent e-mail is kept in the decision log.')}</small></div></div>`);
  };
  PX.CHG.mailfile = el => {
    const picked = Array.from(el.files || []); el.value = ''; if (!mbEl() || !picked.length) return;
    let bytes = MB.files.reduce((a, f) => a + f.size, 0);
    const reads = [];
    for (const f of picked) {
      if (MB.files.length + reads.length >= MB_MAX_FILES) { mbMsg(mbErr('TOO_MANY_FILES')); break; }
      if (!MB_EXT.test(f.name)) { mbMsg(mbErr('BAD_FILE_TYPE')); continue; }
      if (bytes + f.size > MB_MAX_BYTES) { mbMsg(mbErr('FILES_TOO_BIG')); continue; }
      bytes += f.size; mbMsg('');
      reads.push(new Promise(ok => { const r = new FileReader(); r.onload = () => ok({ name: f.name, size: f.size, data: String(r.result).split(',')[1] || '' }); r.onerror = () => ok(null); r.readAsDataURL(f); }));
    }
    Promise.all(reads).then(list => { list.forEach(x => { if (x && x.data) MB.files.push(x); else if (!x) mbMsg(mbErr('BAD_FILE')); }); mbList(); });
  };
  PX.ACT.mailrm = a => { MB.files.splice(+a.dataset.i, 1); mbMsg(''); mbList(); };
  PX.ACT.mailsend = async a => {
    const box = mbEl(); if (!box || MB.busy) return;
    const subject = box.querySelector('[data-mb-sub]').value.trim(), message = box.querySelector('[data-mb-msg-in]').value.trim();
    if (subject.length < 2) return mbMsg(mbErr('BAD_SUBJECT')); if (message.length < 2) return mbMsg(mbErr('BAD_MESSAGE'));
    MB.busy = true; a.disabled = true; mbMsg(T('পাঠানো হচ্ছে…', 'Sending…'), true);
    const r = await api('/api/admin/mail', { id: MB.id, subject, message, key: MB.key, files: MB.files.map(f => ({ name: f.name, data: f.data })) });
    MB.busy = false;
    if (!r.j || !r.j.ok) { a.disabled = false; MB.key = mbKey(); mbMsg(r.status === 0 ? T('ইন্টারনেট দেখে আবার চেষ্টা করুন', 'Check your connection and try again') : mbErr(r.j && r.j.code)); return; }
    MB.files = []; PX.closeModal(); PX.toast(T('ইমেইল পাঠানো হয়েছে', 'E-mail sent'));
  };

  /* ---------- "Email a group" (Mentors CRM tab): one message to every mentor in a group, sent in small batches (server/admin/mailgroup.js) ---------- */
  PX.MG = { groups: null, loading: false, err: '', mail: true };
  const mgState = { group: '', label: '', count: 0, key: '', busy: false, armed: false };
  PX.mgLoad = async force => {
    const s = PX.MG; if (s.loading || (s.groups && !force)) return; s.loading = true; s.err = '';
    const r = await api('/api/admin/mailgroup'); s.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { s.groups = r.j.groups; s.mail = r.j.mail !== false; } else { s.groups = null; s.err = errOf(r.status); }
    if (/^#a-/.test(location.hash) && PX.refresh) PX.refresh();
  };
  PX.mgPage = () => {
    const s = PX.MG; if (!s.groups && !s.err && !s.loading) setTimeout(() => PX.mgLoad(), 0);
    if (!acctMay()) return PX.ui.card(T('গ্রুপে ইমেইল', 'Email a group'), `<p>${T('আপনার লেভেলে এটা ব্যবহারের অনুমতি নেই।', 'Your level cannot use this.')}</p>`);
    const body = s.err ? `<p>${T('লোড করা যায়নি। পরে আবার চেষ্টা করুন।', 'Could not load. Please try again later.')}</p>`
      : !s.groups ? `<p class="mute">${T('লোড হচ্ছে…', 'Loading…')}</p>`
      : `${s.mail ? '' : `<p class="adm-warn">${T('এই সাইটে ইমেইল পাঠানো চালু নেই।', 'Sending e-mail is not switched on for this site.')}</p>`}<div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('গ্রুপ', 'Group')}</th><th>${T('কতজন', 'People')}</th><th></th></tr></thead><tbody>${s.groups.map(g => `<tr><td><b>${esc(g.label)}</b></td><td>${g.count}</td><td>${g.count && s.mail ? `<button class="btn btn-p btn-sm" type="button" data-pa="mgopen" data-g="${esc(g.key)}" data-label="${esc(g.label)}" data-n="${g.count}">${T('ইমেইল লিখুন', 'Write an e-mail')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
    return PX.ui.card(T('গ্রুপে ইমেইল', 'Email a group'), `<p class="soft">${T('একটা গ্রুপ বেছে নিন, লিখুন, আগে নিজেকে টেস্ট পাঠান, তারপর সবাইকে পাঠান। প্রত্যেকে আলাদা মেইল পাবে।', 'Pick a group, write the message, send yourself a test, then send to everyone. Each person gets their own e-mail.')}</p>${body}<p><button class="btn btn-o btn-sm" type="button" data-pa="mgreload">${T('সংখ্যা নতুন করে দেখুন', 'Refresh the numbers')}</button></p>`);
  };
  PX.ACT.mgreload = () => { PX.MG.groups = null; PX.mgLoad(true); };
  PX.ACT.mgopen = a => {
    if (!acctMay()) return;
    Object.assign(mgState, { group: a.dataset.g, label: a.dataset.label, count: +a.dataset.n || 0, key: mbKey(), busy: false, armed: false, force: false, resume: null });
    MB.id = ''; MB.files = []; MB.key = '';
    PX.modal(T('গ্রুপে ইমেইল', 'E-mail a group'), `<div class="mail-box fgrid">
      <p style="margin:0"><b>${esc(mgState.label)}</b><br><small class="mute">${T('মোট', 'Total')}: ${mgState.count}</small></p>
      <div class="fld"><label for="mb-sub">${T('বিষয় (Subject)', 'Subject')}</label><input id="mb-sub" type="text" maxlength="150" data-mb-sub autocomplete="off"></div>
      <div class="fld"><label for="mb-msg">${T('বার্তা', 'Message')}</label><textarea id="mb-msg" rows="9" maxlength="5000" data-mb-msg-in placeholder="Hi {name}, …"></textarea><small class="mute">${T('{name} লিখলে প্রত্যেকের প্রথম নাম বসবে। নিচে একটা "আর না চাইলে hello@chaatro.com-এ লিখুন" লাইন নিজে থেকে যোগ হবে।', '{name} becomes each person\'s first name. A line “write to hello@chaatro.com if you would rather not get these” is added at the bottom.')}</small></div>
      <div class="fld"><div data-mb-files style="display:grid;gap:.35rem"></div>
        <label class="btn btn-o btn-sm" data-mb-add style="cursor:pointer;width:max-content">📎 ${T('ফাইল যুক্ত করুন', 'Attach a file')}<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx" data-pc="mailfile" hidden></label>
        <small class="mute">${T('সর্বোচ্চ ৩টি ফাইল, মোট ৩ এমবি।', 'Up to 3 files, 3 MB together.')}</small></div>
      <div class="fld"><small class="err" role="alert" data-mb-msg style="display:block"></small>
        <button class="btn btn-o" type="button" data-pa="mgtest">${T('আগে আমাকে টেস্ট পাঠান', 'Send me a test first')}</button>
        <button class="btn btn-p" type="button" data-pa="mgsend">${T('সবাইকে পাঠান', 'Send to everyone')} (${mgState.count})</button></div></div>`);
  };
  const mgFields = () => { const box = mbEl(); if (!box) return null; return { subject: box.querySelector('[data-mb-sub]').value.trim(), message: box.querySelector('[data-mb-msg-in]').value.trim() }; };
  const mgErr = c => ({ BAD_GROUP: T('গ্রুপটা পাওয়া যায়নি', 'Group not found'), EMPTY_GROUP: T('এই গ্রুপে এখন কেউ নেই', 'Nobody is in this group now'), BAD_KEY: T('আবার চেষ্টা করুন', 'Please try again'), DB_ERROR: T('ডেটাবেজ পড়া যায়নি, আবার চেষ্টা করুন', 'The database could not be read, please try again') }[c] || mbErr(c));
  PX.ACT.mgtest = async a => {
    const f = mgFields(); if (!f || mgState.busy) return;
    if (f.subject.length < 2) return mbMsg(mbErr('BAD_SUBJECT')); if (f.message.length < 2) return mbMsg(mbErr('BAD_MESSAGE'));
    mgState.busy = true; a.disabled = true; mbMsg(T('টেস্ট পাঠানো হচ্ছে…', 'Sending the test…'), true);
    const r = await api('/api/admin/mailgroup', { group: mgState.group, subject: f.subject, message: f.message, test: true, files: MB.files.map(x => ({ name: x.name, data: x.data })) });
    mgState.busy = false; a.disabled = false;
    mbMsg(r.j && r.j.ok ? T('টেস্ট মেইল আপনার ঠিকানায় গেছে: ', 'Test sent to ') + r.j.to : (r.status === 0 ? T('ইন্টারনেট দেখে আবার চেষ্টা করুন', 'Check your connection and try again') : mgErr(r.j && r.j.code)), !!(r.j && r.j.ok));
  };
  PX.ACT.mgsend = async a => {
    const f = mgFields(); if (!f || mgState.busy) return;
    if (f.subject.length < 2) return mbMsg(mbErr('BAD_SUBJECT')); if (f.message.length < 2) return mbMsg(mbErr('BAD_MESSAGE'));
    if (!mgState.armed) { mgState.armed = true; a.textContent = T('নিশ্চিত: ', 'Confirm: send to ') + mgState.count + T(' জনকে পাঠান', ' people'); mbMsg(T('আবার চাপলে পাঠানো শুরু হবে। আপনি কি টেস্ট দেখেছেন?', 'Press again to start sending. Did you look at the test?')); return; }
    mgState.busy = true; a.disabled = true;
    let { off, sent, failed } = mgState.resume || { off: 0, sent: 0, failed: 0 }; const force = !!mgState.force; let bad = []; mgState.resume = null;
    const files = MB.files.map(x => ({ name: x.name, data: x.data }));
    for (;;) {
      mbMsg(T('পাঠানো হচ্ছে… ', 'Sending… ') + Math.min(off, mgState.count) + '/' + mgState.count);
      const r = await api('/api/admin/mailgroup', { group: mgState.group, subject: f.subject, message: f.message, files, key: mgState.key, offset: off, force, sent, failed });
      if (!r.j || !r.j.ok) {
        if (r.j && r.j.code === 'RECENT_DUPLICATE') { mgState.busy = false; a.disabled = false; mgState.armed = true; a.textContent = T('তবুও পাঠান', 'Send anyway'); mgState.force = true; mbMsg(T('গত ২৪ ঘণ্টায় এই গ্রুপে একই বিষয়ে মেইল গেছে। তবুও পাঠাতে চাইলে আবার চাপুন।', 'The same subject went to this group in the last 24 hours. Press again to send anyway.')); return; }
        mgState.busy = false; a.disabled = false; mbMsg((r.status === 0 ? T('ইন্টারনেট চলে গেছে', 'Connection lost') : mgErr(r.j && r.j.code)) + ' — ' + T('পাঠানো হয়েছে ', 'sent so far ') + sent + '/' + mgState.count + T('। আবার চাপলে যেখান থেকে থেমেছিল সেখান থেকে চলবে।', '. Press again to carry on from here.'));
        mgState.resume = { off, sent, failed }; return;
      }
      sent += r.j.sent; failed += r.j.failed; off = r.j.next; bad = bad.concat(r.j.failedTo || []);
      if (r.j.done) break;
    }
    mgState.busy = false; MB.files = []; PX.closeModal();
    PX.toast(T('পাঠানো ', 'Sent ') + sent + (failed ? T(', ব্যর্থ ', ', failed ') + failed : ''));
    if (failed && bad.length) PX.toast(T('ব্যর্থ ঠিকানা: ', 'Failed: ') + bad.slice(0, 5).join(', '));
  };

  /* ---------- "Not applied yet": signed in from Become a Mentor, no application sent (Mentors CRM tab) ---------- */
  PX.NA = { rows: null, loading: false, err: '' };
  PX.naLoad = async force => {
    const s = PX.NA; if (s.loading || (s.rows && !force)) return; s.loading = true; s.err = '';
    const r = await api('/api/admin/teachers?view=notapplied'); s.loading = false;
    if (r.status === 200 && r.j && r.j.ok) s.rows = r.j.notApplied.rows; else { s.rows = null; s.err = errOf(r.status); }
    if (/^#a-/.test(location.hash) && PX.refresh) PX.refresh();
  };

  const roleName = r => ({ student: T('শিক্ষার্থী', 'Student'), teacher: T('মেন্টর', 'Mentor'), admin: T('অ্যাডমিন', 'Admin'), institution: T('প্রতিষ্ঠান', 'Institution') }[r] || r);
  /* what approving would do for the account that sent this application */
  const accNote = a => (!a.account
    ? T('আবেদনটি লগইন ছাড়া জমা হয়েছে। অনুমোদন করলেও কোনো অ্যাকাউন্ট মেন্টর হবে না।', 'This application was sent without logging in. Approving it will not make any account a mentor.')
    : T('যে অ্যাকাউন্ট থেকে জমা হয়েছে: ', 'Sent from the account: ') + a.account.email + ' (' + roleName(a.account.role) + ')');
  const decideBar = a => `<div class="adm-decide"><p class="${a.account ? 'mute' : 'adm-warn'}">${esc(accNote(a))}</p><div class="btns">${a.review !== 'approved' ? `<button class="btn btn-p btn-sm" type="button" data-ad="ask" data-d="approved" data-id="${esc(a.id)}">${T('অনুমোদন করুন', 'Approve')}</button>` : ''}${a.review !== 'rejected' ? `<button class="btn btn-o btn-sm" type="button" data-ad="ask" data-d="rejected" data-id="${esc(a.id)}">${T('বাতিল করুন', 'Reject')}</button>` : ''}</div></div>`;

  const askDecision = (id, d) => {
    const a = S.teachers.data && S.teachers.data.applications.rows.find(x => x.id === id); if (!a) return;
    const ok = d === 'approved', acc = a.account;
    let effect;
    if (ok) effect = !acc ? accNote(a) : acc.role === 'student' ? T(acc.email + ' অ্যাকাউন্টটি শিক্ষার্থী থেকে মেন্টর হবে। তিনি আর শিক্ষার্থী ড্যাশবোর্ড দেখবেন না।', 'The account ' + acc.email + ' will change from student to mentor. It will no longer see the student dashboard.') : T('অ্যাকাউন্টের ভূমিকা (' + roleName(acc.role) + ') বদলাবে না।', 'The account role (' + roleName(acc.role) + ') will not change.');
    else effect = acc && acc.role === 'teacher' && a.review === 'approved' ? T(acc.email + ' অ্যাকাউন্টের মেন্টর ভূমিকা তুলে নেওয়া হবে (অন্য কোনো অনুমোদিত আবেদন না থাকলে)।', 'The mentor role of ' + acc.email + ' will be removed (unless another approved application exists).') : T('আবেদনটি বাতিল হিসেবে চিহ্নিত হবে। কিছু মুছে যাবে না।', 'The application will be marked as rejected. Nothing is deleted.');
    PX.modal(ok ? T('আবেদন অনুমোদন করবেন?', 'Approve this application?') : T('আবেদন বাতিল করবেন?', 'Reject this application?'),
      `<p><b>${esc(a.name)}</b> · ${esc(a.ref)}</p><p>${esc(effect)}</p><div class="btns adm-confirm"><button class="btn btn-o" type="button" data-pa="close">${T('ফিরে যান', 'Go back')}</button><button class="btn btn-p" type="button" data-ad="decide" data-d="${d}" data-id="${esc(a.id)}">${ok ? T('হ্যাঁ, অনুমোদন করুন', 'Yes, approve') : T('হ্যাঁ, বাতিল করুন', 'Yes, reject')}</button></div>`);
  };

  const RESULT = {
    granted: ['অ্যাকাউন্টটি এখন মেন্টর।', 'The account is now a mentor.'],
    already: ['অ্যাকাউন্টটি আগে থেকেই মেন্টর।', 'The account was already a mentor.'],
    removed: ['অ্যাকাউন্টের মেন্টর ভূমিকা তুলে নেওয়া হয়েছে।', 'The mentor role was removed from the account.'],
    still: ['অন্য অনুমোদিত আবেদন থাকায় অ্যাকাউন্টটি মেন্টর থাকল।', 'The account stays a mentor because another application is approved.'],
    kept: ['অ্যাকাউন্টের ভূমিকা বদলায়নি।', 'The account role was not changed.'],
    nolink: ['কোনো অ্যাকাউন্ট যুক্ত নেই, তাই কারও ভূমিকা বদলায়নি।', 'No account is linked, so no role changed.'],
    unchanged: ['কারও ভূমিকা বদলায়নি।', 'No role changed.'],
  };
  const decide = async (btn, id, d) => {
    if (S.teachers.saving) return; S.teachers.saving = true; btn.disabled = true;
    const r = await api('/api/admin/teachers', { id, decision: d });
    S.teachers.saving = false; PX.closeModal();
    if (r.status === 200 && r.j && r.j.ok) {
      const m = RESULT[r.j.account] || RESULT.unchanged;
      A.notify((d === 'approved' ? T('অনুমোদিত। ', 'Approved. ') : T('বাতিল করা হয়েছে। ', 'Rejected. ')) + T(m[0], m[1]), false);
    } else A.notify(r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.') : r.status === 401 ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : T('সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'Could not save. Please try again.'), true);
    reset('teachers'); reset('summary'); PX.refresh();   /* always show what the database says now */
  };

  const appCard = a => {
    const open = !!S.teachers.open[a.id];
    const head = `<div class="adm-app-h"><div><b>${esc(a.name)}</b><small>${esc(a.ref)} · ${esc(a.email)} · ${dt(a.at)} · ${T('সোর্স', 'Source')}: ${esc(a.source || 'Direct')}</small></div><div class="adm-app-r">${revChip(a.review)}<button class="btn btn-o btn-sm" type="button" data-ad="toggle" data-k="teachers" data-id="${esc(a.id)}" aria-expanded="${open}">${open ? T('লুকান', 'Hide') : T('বিস্তারিত', 'Details')} ${open ? '▴' : '▾'}</button></div></div>`;
    if (!open) return `<div class="card adm-app">${head}</div>`;
    const files = a.files.length ? a.files.map(f => `<li><span><b>${esc(FL[f.key] || f.key)}</b> · ${esc(f.name)} <small>${kb(f.size)}</small></span><button class="btn btn-o btn-sm" type="button" data-ad="file" data-path="${esc(f.path)}">${T('খুলুন', 'Open')}</button></li>`).join('') : `<li class="mute">${T('কোনো ফাইল নেই', 'No files')}</li>`;
    const vb = a.account && a.account.role === 'teacher' ? `<p class="adm-viewas">${viewBtn(a.account.id, 'teacher')}</p>` : '';
    return `<div class="card adm-app">${head}${vb}<dl class="adm-kv">${kv(T('আবেদন নম্বর', 'Application ID'), esc(a.ref))}${kv(T('নাম', 'Full name'), esc(a.name))}${kv(T('মোবাইল', 'Mobile'), esc(a.phone))}${kv(T('ইমেইল', 'Email'), esc(a.email))}${kv(T('জেলা', 'District'), esc(a.district))}${kv(T('প্রতিষ্ঠান', 'Institution'), esc(a.institution))}${kv(T('বিভাগ', 'Department'), esc(a.dept))}${kv(T('অবস্থা (শিক্ষা)', 'Status'), esc(stat(a.status)))}${kv(T('গ্র্যাজুয়েশনের বছর', 'Graduation year'), esc(a.year))}${kv(T('ভার্সন', 'Version'), esc((a.versions || []).map(vrs).join(', ')))}${kv(T('বিষয়', 'Subjects'), esc((a.subjects || []).map(subj).join(', ') + (a.subjectsOther ? ' · ' + a.subjectsOther : '')))}${kv(T('প্রোগ্রাম', 'Programs'), esc((a.programs || []).map(prog).join(', ')))}${kv(T('ক্লাসের ধরন', 'Class formats'), esc((a.formats || []).join(', ')))}${kv(T('অভিজ্ঞতা (বছর)', 'Experience (years)'), a.experience == null ? '' : num(a.experience))}${kv(T('রেফারেল কোড', 'Referral code'), esc(a.referral))}${kv(T('জমার সময়', 'Submitted'), dt(a.at))}${kv(T('অবস্থা', 'Review status'), revChip(a.review))}</dl><h4>${T('পরিচিতি', 'Bio')}</h4><p class="adm-bio">${esc(a.bio)}</p><h4>${T('ফাইল (৬০ সেকেন্ডের লিংক)', 'Files (60-second links)')}</h4><ul class="adm-files">${files}</ul>${decideBar(a)}</div>`;
  };

  const NOACCESS = () => msg(T('এই অংশে প্রবেশাধিকার নেই', 'No access to this section'), T('আপনার অ্যাডমিন স্তর এটা দেখার অনুমতি দেয় না।', 'Your admin level is not allowed to see this.'));
  const LOADING = () => `<div class="card adm-msg">${T('লোড হচ্ছে…', 'Loading…')}</div>`;
  /* start loading when needed; returns the data, or the HTML to show meanwhile */
  const need = k => { const s = S[k]; if (!s.data && !s.err && !s.loading) setTimeout(() => load(k), 0); return s.err ? { html: errView(k, s) } : s.data ? { d: s.data } : { html: LOADING() }; };

  const applicationsView = () => {
    const r = need('teachers'); if (r.html) return r.html; const d = r.d;
    const apps = d.applications.rows.length ? d.applications.rows.map(appCard).join('') + pager('teachers', { page: d.page, size: d.size, total: d.applications.total }) : msg(T('এখনও কোনো মেন্টর আবেদন আসেনি', 'No mentor applications yet'), T('"মেন্টর হন" ফর্মে কেউ আবেদন করলে এখানে দেখা যাবে।', 'Applications submitted through the "Become a mentor" form will appear here.'));
    const tabs = `<div class="ptabs" role="tablist">${[['all', T('সব', 'All')], ['new', T('নতুন আবেদন', 'New')], ['pending', T('পেন্ডিং', 'Pending')], ['approved', T('অনুমোদিত', 'Approved')], ['rejected', T('বাতিল', 'Rejected')]].map(x => `<button type="button" role="tab" aria-selected="${S.teachers.status === x[0]}" data-ad="filter" data-k="teachers" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    const srcF = `<div class="tfl"><label>${T('সোর্স', 'Source')}<select data-adf="source" data-k="teachers">${SRC().reduce((h, x) => h + `<option value="${esc(x[0])}"${x[0] === S.teachers.source ? ' selected' : ''}>${esc(x[1])}</option>`, `<option value="">${T('সব সোর্স', 'All sources')}</option>`)}</select></label></div>`;
    return tabs + srcF + bar('teachers', T('নাম, ইমেইল, ফোন, আবেদন আইডি বা প্রতিষ্ঠান', 'Name, email, phone, application id or institution'), d.applications.total, T('মোট আবেদন', 'Total applications')) + apps;
  };

  const payTbl = (os, fx) => { fx = fx || { cTitle: {}, tName: {}, cOwner: {}, pM: {} }; return `<div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('তারিখ', 'Date')}</th><th>${T('ক্রেতা', 'Buyer')}</th><th>${T('সোর্স', 'Source')}</th><th>${T('কোর্স / পণ্য', 'Course / item')}</th><th>${T('মেন্টর', 'Mentor')}</th><th>${T('পেমেন্টের ধরন', 'Payment type')}</th><th>${T('পরিমাণ', 'Amount')}</th><th>${T('অবস্থা', 'Status')}</th><th>${T('ধরন', 'Mode')}</th><th></th></tr></thead><tbody>${os.map(o => `<tr><td>${dt(o.at)}</td><td><b>${esc(o.name || '—')}</b><small class="adm-sm">${esc([o.phone, o.email].filter(Boolean).join(' · '))}</small></td><td>${esc(o.source || 'Direct')}</td><td>${esc(fx.cTitle[o.cid] || o.product || '—')}<small class="adm-sm">${esc(o.txn || o.orderId || '')}</small></td><td>${esc(fx.tName[fx.cOwner[o.cid]] || '—')}</td><td>${o.plan ? planName(o.plan, fx.pM[o.plan]) : '—'}</td><td>${money(o.amount)}</td><td>${stChip(o.status)}${o.refund ? `<small class="adm-sm">${o.refund.full ? '' : T('আংশিক রিফান্ড: ', 'Partly refunded: ') + money(o.refund.amount) + ' · '}${esc(o.refund.reason || '')}${o.refund.ref ? ' · ' + esc(o.refund.ref) : ''}</small>` : ''}</td><td>${modeChip(o.sandbox)}</td><td>${o.status === 'SUCCESS' && o.txn ? `<button class="btn btn-o btn-sm" type="button" data-ad="refundask" data-txn="${esc(o.txn)}">${T('রিফান্ড', 'Refund')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`; };
  /* ---------- class reviews waiting for approval ----------
     A student's review of a class is shown nowhere public until an admin approves it here; once approved it
     appears on the teacher's profile, on the course page and in the home-page carousel. */
  const loadCrev = async () => {
    const s0 = S.crev; if (s0.loading) return; s0.loading = true; s0.err = '';
    const r = await api('/api/admin/sessions?view=reviews&status=' + s0.status);
    s0.loading = false;
    if (r.status === 200 && r.j && r.j.ok) { s0.data = r.j.rows || []; s0.needsSql = !!r.j.needsSql; } else { s0.data = null; s0.err = errOf(r.status); }
    if (/^#a-reviews/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const stars = k => '★★★★★'.slice(0, Math.max(0, Math.min(5, +k || 0))) + '☆☆☆☆☆'.slice(0, 5 - Math.max(0, Math.min(5, +k || 0)));
  const classReviewsCard = () => {
    const s0 = S.crev, title = T('ক্লাস রিভিউ (স্টুডেন্টদের দেওয়া)', 'Class reviews from students');
    if (!s0.data && !s0.err && !s0.loading) setTimeout(loadCrev, 0);
    const tabs = `<div class="ptabs" role="tablist">${[['pending', T('অপেক্ষমাণ', 'Pending')], ['approved', T('অনুমোদিত', 'Approved')], ['rejected', T('বাতিল', 'Rejected')]].map(x => `<button type="button" role="tab" aria-selected="${s0.status === x[0]}" data-ad="crevtab" data-v="${x[0]}">${x[1]}</button>`).join('')}</div>`;
    let inner;
    if (s0.err) inner = `<div class="alert bad"><div><p>${T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-ad="crevretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`;
    else if (!s0.data) inner = `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`;
    else if (s0.needsSql) inner = `<div class="alert warn"><div><b>${T('ডাটাবেস আপডেট বাকি', 'Database update pending')}</b><p>${T('রিভিউ অনুমোদনের ঘরটি এখনো ডাটাবেসে যোগ করা হয়নি, তাই এখানে কিছু দেখাচ্ছে না। course-room.sql ফাইলটি চালালে কাজ করবে।', 'The approval column has not been added to the database yet, so nothing shows here. Running course-room.sql fixes it.')}</p></div></div>`;
    else if (!s0.data.length) inner = `<p class="pempty">${s0.status === 'pending' ? T('অনুমোদনের অপেক্ষায় কোনো রিভিউ নেই।', 'No reviews are waiting for approval.') : T('এখানে কিছু নেই।', 'Nothing here.')}</p>`;
    else inner = `<div class="tbl-w"><table class="ptbl"><thead><tr><th>${T('তারিখ', 'Date')}</th><th>${T('স্টুডেন্ট', 'Student')}</th><th>${T('কোর্স ও মেন্টর', 'Course & mentor')}</th><th>${T('রেটিং', 'Rating')}</th><th>${T('রিভিউ', 'Review')}</th><th></th></tr></thead><tbody>`
      + s0.data.map(x => `<tr><td>${dd(x.at)}</td><td><b class="nm">${esc(x.student || '—')}</b></td><td>${esc(x.course || '—')}${x.teacher ? `<br><small class="soft">${esc(x.teacher)}</small>` : ''}</td><td title="${num(x.rating)}">${stars(x.rating)}</td><td>${esc(x.text || '')}</td>`
        + `<td>${s0.status !== 'approved' ? `<button class="btn btn-p btn-sm" type="button" data-ad="crevok" data-id="${esc(x.id)}">${T('অনুমোদন', 'Approve')}</button> ` : ''}`
        + `${s0.status !== 'rejected' ? `<button class="btn btn-o btn-sm danger" type="button" data-ad="crevno" data-id="${esc(x.id)}">${T('বাতিল', 'Reject')}</button>` : ''}`
        + `${s0.status !== 'pending' ? ` <button class="btn btn-o btn-sm" type="button" data-ad="crevwait" data-id="${esc(x.id)}">${T('অপেক্ষায় রাখুন', 'Back to pending')}</button>` : ''}</td></tr>`).join('')
      + '</tbody></table></div>';
    return PX.ui.card(title, `<p class="soft">${T('অনুমোদন দিলে রিভিউটি মেন্টরের প্রোফাইল, কোর্স পেজ ও হোম পেজে দেখাবে। অনুমোদন না দিলে কোথাও দেখাবে না।', 'Once approved, a review shows on the mentor\'s profile, the course page and the home page. Until then it is shown nowhere.')}</p>` + tabs + inner);
  };

  /* the choices for the filters (courses, teachers, payment plans), loaded once; the page works without them */
  const loadFac = async () => {
    const s = S.payments; if (s.fac || s.facLoading) return; s.facLoading = true;
    const r = await api('/api/admin/orders?view=facets');
    s.facLoading = false; const j = r.status === 200 && r.j && r.j.ok ? r.j : {}; s.fac = { courses: Array.isArray(j.courses) ? j.courses : [], teachers: Array.isArray(j.teachers) ? j.teachers : [], plans: Array.isArray(j.plans) ? j.plans : [] };
    if (/^#a-payments/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const planName = (key, m) => key === 'full' ? T('একবারে পুরো', 'One-time') : key === 'month' ? T('মাসিক', 'Monthly') : m > 1 ? T(num(m) + ' মাসে একবার', 'Every ' + m + ' months') : esc(key);
  const paymentsView = () => {
    const s = S.payments;
    if (!s.fac) setTimeout(loadFac, 0);
    const fac = s.fac || { courses: [], teachers: [], plans: [] };
    const op = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${l}</option>`;
    const sel = (k, label, all, items, cur) => `<label>${label}<select data-adf="${k}" data-k="payments">${op('', all, cur)}${items.map(x => op(x[0], x[1], cur)).join('')}</select></label>`;
    const cTitle = {}; fac.courses.forEach(c => { cTitle[c.id] = c.title; });
    const tName = {}; fac.teachers.forEach(t => { tName[t.id] = t.name || t.id; });
    const cOwner = {}; fac.courses.forEach(c => { cOwner[c.id] = c.tid; });
    const pM = {}; fac.plans.forEach(p => { pM[p.key] = p.m; });
    const statuses = [['paid', T('সফল (Paid)', 'Paid')], ['pending', T('অপেক্ষমাণ (Pending)', 'Pending')], ['failed', T('ব্যর্থ (Failed)', 'Failed')], ['cancel', T('বাতিল (Cancelled)', 'Cancelled')], ['refunded', T('রিফান্ড (Refunded)', 'Refunded')]];
    const filt = `<div class="tfl pay-fl">${sel('status', T('অবস্থা', 'Status'), T('সব অবস্থা', 'All statuses'), statuses, s.status === 'all' ? '' : s.status)}`
      + sel('cid', T('কোর্স', 'Course'), T('সব কোর্স', 'All courses'), fac.courses.slice().sort((a, b) => String(a.title).localeCompare(String(b.title))).map(c => [c.id, esc(c.title)]), s.cid)
      + sel('tid', T('মেন্টর', 'Mentor'), T('সব মেন্টর', 'All mentors'), fac.teachers.slice().sort((a, b) => String(a.name).localeCompare(String(b.name))).map(t => [t.id, esc(t.name || t.id) + (t.pid ? ' · ID ' + esc(t.pid) : '')]), s.tid)
      + sel('source', T('সোর্স', 'Source'), T('সব সোর্স', 'All sources'), SRC(), s.source)
      + sel('plan', T('পেমেন্টের ধরন', 'Payment type'), T('সব ধরন', 'All types'), fac.plans.slice().sort((a, b) => a.m - b.m).map(p => [p.key, planName(p.key, p.m)]), s.plan) + '</div>';
    const r = need('payments'); const head = filt + bar('payments', T('স্টুডেন্ট আইডি, ফোন, ইমেইল, অর্ডার বা ট্রানজেকশন আইডি', 'Student id, phone, e-mail, order or transaction id'), r.d ? r.d.total : null, T('মোট অর্ডার', 'Orders'));
    if (r.html) return head + r.html; const d = r.d;
    /* a payment the student made but never came back from stays "Pending": this asks the gateway again and
       settles the ones that really went through, so they get the course they paid for */
    const recheck = `<button class="btn btn-o btn-sm" type="button" data-ad="repend">${T('অপেক্ষমাণ পেমেন্ট আবার যাচাই করুন', 'Re-check pending payments')}</button>`;
    const filtered = s.q || s.from || s.to || s.cid || s.tid || s.plan || s.source || s.status !== 'all';
    const none = filtered ? msg(T('এই ফিল্টারে কোনো অর্ডার মেলেনি', 'No order matches these filters'), T('অন্য ফিল্টার, আইডি, ফোন, ইমেইল বা তারিখ দিয়ে দেখুন।', 'Try other filters, id, phone, e-mail or a different date.')) : msg(T('কোনো অর্ডার নেই', 'No orders'), '');
    return head + `<div class="adm-bar">${recheck}${filtered ? ` <button class="btn btn-o btn-sm" type="button" data-ad="payclr">${T('ফিল্টার মুছুন', 'Clear filters')}</button>` : ''}</div>` + (d.orders.length ? `<div class="card">${payTbl(d.orders, { cTitle, tName, cOwner, pM })}${pager('payments', d)}</div>` : none);
  };

  /* "Sources": where sign-ups, mentor applications and paid orders came from, for a date range (server/admin/sources.js) */
  const SS = { from: '', to: '', data: null, loading: false, err: '' };
  const loadSources = async () => {
    if (SS.loading) return; SS.loading = true; SS.err = '';
    const r = await api('/api/admin/sources?x=1' + (SS.from ? '&from=' + SS.from : '') + (SS.to ? '&to=' + SS.to : ''));
    SS.loading = false;
    if (r.status === 200 && r.j && r.j.ok) SS.data = r.j; else { SS.data = null; SS.err = errOf(r.status); }
    if (/^#a-/.test(location.hash) && PX.refresh) PX.refresh();
  };
  const sourcesCard = () => {
    if (!SS.data && !SS.err && !SS.loading) setTimeout(loadSources, 0);
    const d = SS.data, th = a => a.map(x => `<th>${x}</th>`).join('');
    const cols = [T('সাইন-আপ', 'Sign-ups'), T('মেন্টর আবেদন', 'Mentor applications'), T('অনুমোদিত মেন্টর', 'Approved mentors')].concat(!d || d.money ? [T('পেইড অর্ডার', 'Paid orders'), T('আয় (BDT)', 'Revenue (BDT)')] : []);
    const rowsOf = list => list.map(x => `<tr><td><b>${esc(x.label)}</b></td><td>${num(x.signups)}</td><td>${num(x.applied)}</td><td>${num(x.approved)}</td>${d.money ? `<td>${num(x.paid)}</td><td>${money(x.revenue)}</td>` : ''}</tr>`).join('');
    const tbl = (name, list) => `<h4>${name}</h4>` + (list.length ? `<div class="tbl-w"><table class="ptbl"><thead><tr><th>${name}</th>${th(cols)}</tr></thead><tbody>${rowsOf(list)}</tbody></table></div>` : `<p class="mute">${T('এই সময়ে কিছু নেই', 'Nothing in this period')}</p>`);
    const dates = `<div class="tfl" data-dqbox><label>${T('শুরু', 'From')}<input type="date" data-adsrc="from" value="${esc(SS.from)}"></label><label>${T('শেষ', 'To')}<input type="date" data-adsrc="to" value="${esc(SS.to)}"></label>${PX.ui.dateQuick()}</div>`;
    const body = SS.err ? `<p>${SS.err === 'forbidden' ? T('আপনার লেভেলে এটা দেখার অনুমতি নেই।', 'Your level cannot see this.') : T('লোড করা যায়নি।', 'Could not load.')}</p>`
      : !d ? `<p class="mute">${T('লোড হচ্ছে…', 'Loading…')}</p>`
      : `<p class="mute">${T('প্রতিটি মানুষ বা অর্ডার তার সর্বশেষ সোর্স (last touch) অনুযায়ী গোনা হয়।', 'Each person or order is counted under its last source (last touch).')}${d.partial ? ' ' + T('(খুব বড় সময়, প্রথম অংশ গোনা হয়েছে)', '(very large range: only the first part was counted)') : ''}</p>` + tbl(T('সোর্স', 'Source'), d.sources || []) + tbl(T('ক্যাম্পেইন', 'Campaign'), d.campaigns || []);
    return PX.ui.card(T('কোথা থেকে আসছে (সোর্স)', 'Sources'), dates + body);
  };
  document.addEventListener('change', e => { const t = e.target; if (!t || !t.matches || !t.matches('input[data-adsrc]')) return; SS[t.dataset.adsrc] = t.value; SS.data = null; SS.err = ''; if (PX.refresh) PX.refresh(); });
  /* ---------- the admin menu, grouped; and the dashboard as a "control room" ----------
     The many pages of the panel are put under a few headings, in the side menu and as tiles on the dashboard, so the main
     things are found without hunting through one long list. No page is removed and no address changes: a page that is not
     named below simply stays a plain link. (The Settings heading is made in js/portal-settings.js.) */
  const AGROUPS = () => [
    ['g-mentors', T('মেন্টর', 'Mentors'), 'users', ['applications', 'teachers', 'reviews']],
    ['g-courses', T('কোর্স', 'Courses'), 'book', ['courses', 'bundles', 'inst']],
    ['g-students', T('স্টুডেন্ট', 'Students'), 'user', ['students']],
    ['g-classes', T('ক্লাস', 'Classes'), 'calendar', ['classes', 'video', 'demo', 'holidays']],
    ['g-money', T('টাকা-পয়সা', 'Money'), 'award', ['payments', 'payouts', 'affiliates']],
    ['g-events', T('ওয়েবিনার ও সার্ভিস', 'Webinars & services'), 'calendar', ['webinars', 'professionals']],
    ['g-marketing', T('মার্কেটিং', 'Marketing'), 'chart', ['analytics', 'content', 'blog']],
    ['g-support', T('সাপোর্ট', 'Support'), 'phone', ['support']],
  ];
  const regroup = nav => {
    const top = nav.filter(x => !x.group), used = new Set(), out = [];
    const home = top.find(x => x.k === 'home'); if (home) { out.push(home); used.add('home'); }
    AGROUPS().forEach(([id, l, i, keys]) => {
      const items = keys.map(k => top.find(x => x.k === k)).filter(Boolean); items.forEach(x => used.add(x.k));
      if (items.length === 1) out.push(items[0]); else if (items.length) out.push({ group: id, l, i, items });
    });
    /* "My profile" goes with the settings; anything not named above keeps its own place in the list */
    const mine = top.find(x => x.k === 'profile'); if (mine) used.add('profile');
    top.filter(x => !used.has(x.k)).forEach(x => out.push(x));
    nav.filter(x => x.group).forEach(g => out.push(mine && g.group === 'settings' ? Object.assign({}, g, { items: g.items.concat([mine]) }) : g));
    if (mine && !nav.some(x => x.group === 'settings')) out.push(mine);
    return out;
  };
  const navNow = () => (A.level ? regroup(PX.nav.a()) : []);
  const flatNav = nav => [].concat(...nav.map(x => (x.group ? x.items : [x])));
  /* pinned pages: this admin's own short-cuts, kept in this browser */
  const pinKey = () => 'chaatro_pins:' + ((A.user && A.user.id) || '');
  const pins = () => { try { const v = JSON.parse(localStorage.getItem(pinKey()) || '[]'); return Array.isArray(v) ? v.filter(x => typeof x === 'string').slice(0, 8) : []; } catch (e) { return []; } };
  const togglePin = k => { try { const p = pins(), i = p.indexOf(k); if (i >= 0) p.splice(i, 1); else if (p.length < 8) p.push(k); localStorage.setItem(pinKey(), JSON.stringify(p)); } catch (e) { /* pins are a convenience */ } };
  /* what waits for an admin, as [label, how many, page] ; d = the dashboard summary */
  const todoOf = d => { const t = d.todo || {}, m = d.money; return [
    [T('মেন্টর আবেদন', 'Mentor applications'), d.applications, 'applications'], [T('কোর্স অনুমোদন', 'Courses to approve'), t.courseReview, 'courses'],
    [T('অপেক্ষমাণ পেমেন্ট', 'Pending payments'), m && m.pending, 'payments'], [T('মেন্টর পে-আউট রিকোয়েস্ট', 'Mentor payout requests'), t.payoutReq, 'payouts'],
    [T('অ্যাফিলিয়েট আবেদন', 'Affiliate applications'), t.affApps, 'affiliates'], [T('অ্যাফিলিয়েট পে-আউট', 'Affiliate payouts'), t.affPayouts, 'affiliates'],
    [T('ওয়েবিনার অনুমোদন', 'Webinars to approve'), t.webinars, 'webinars'], [T('খোলা সাপোর্ট টিকিট', 'Open support tickets'), t.tickets, 'support'],
  ].filter(x => x[1] != null && can2(x[2])); };
  const can2 = k => !CAN[k] || CAN[k].includes(A.level);
  const controlRoom = d => {
    const nav = navNow(), flat = flatNav(nav).filter(x => x.k !== 'home'), byK = {}; flat.forEach(x => { byK[x.k] = x; });
    const todo = todoOf(d), waiting = todo.filter(x => x[1] > 0), cnt = {}; waiting.forEach(x => { cnt[x[2]] = (cnt[x[2]] || 0) + x[1]; });
    const todoCard = PX.ui.card(T('আজ যা করতে হবে', 'To do today'), waiting.length
      ? `<div class="ah-todo">${waiting.map(x => `<a class="ah-do" href="#a-${x[2]}"><b>${num(x[1])}</b><span>${x[0]}</span></a>`).join('')}</div>`
      : `<p class="ok-t" data-ah-clear>✓ ${T('এখন কিছুই অপেক্ষায় নেই।', 'Nothing is waiting right now.')}</p>`);
    const pn = pins().filter(k => byK[k]);
    const pinRow = pn.length ? `<div class="ah-pins" data-ah-pins><small>${T('পিন করা', 'Pinned')}</small>${pn.map(k => `<a class="ah-pin" href="#a-${k}">${CH.ic(byK[k].i)}<span>${byK[k].l}</span></a>`).join('')}</div>` : '';
    const find = `<div class="ah-find"><input type="search" data-ah-find autocomplete="off" placeholder="${T('খুঁজুন: পাতার নাম, অথবা স্টুডেন্ট / মেন্টরের নাম বা ফোন', 'Search: a page, or a student / mentor by name or phone')}" aria-label="${T('খুঁজুন', 'Search')}"><div class="ah-res" data-ah-res hidden></div></div>`;
    const star = k => `<button type="button" class="ah-star${pn.includes(k) ? ' on' : ''}" data-ah-pin="${esc(k)}" aria-pressed="${pn.includes(k) ? 'true' : 'false'}" title="${pn.includes(k) ? T('পিন সরান', 'Unpin') : T('ড্যাশবোর্ডে পিন করুন', 'Pin to the dashboard')}">${pn.includes(k) ? '★' : '☆'}</button>`;
    const tile = g => { const items = g.group ? g.items : [g], n = items.reduce((a, x) => a + (cnt[x.k] || 0), 0);
      return `<section class="ah-tile" data-ah-tile="${esc(g.group || g.k)}"><a class="ah-th" href="#a-${items[0].k}">${CH.ic(g.i)}<b>${g.l}</b>${n ? `<em>${num(n)}</em>` : ''}</a>
        <ul>${items.map(x => `<li><a href="#a-${x.k}">${x.l}</a>${cnt[x.k] ? `<em>${num(cnt[x.k])}</em>` : ''}${star(x.k)}</li>`).join('')}</ul></section>`; };
    return todoCard + find + pinRow + `<div class="ah-tiles">${nav.filter(x => x.k !== 'home').map(tile).join('')}</div>`;
  };
  /* the search box: pages by name as you type; and two ways on to the people lists with the words filled in */
  const findNow = q => {
    const box = document.querySelector('[data-ah-res]'); if (!box) return;
    const w = String(q || '').trim().toLowerCase(); if (w.length < 2) { box.hidden = true; box.innerHTML = ''; return; }
    const hits = flatNav(navNow()).filter(x => x.k !== 'home' && (String(x.l).toLowerCase().includes(w) || x.k.includes(w))).slice(0, 8);
    const ppl = [can2('students') && ['students', T('স্টুডেন্টদের মধ্যে খুঁজুন', 'Search students for')], can2('applications') && ['teachers', T('মেন্টরদের মধ্যে খুঁজুন', 'Search mentors for')]].filter(Boolean);
    box.innerHTML = hits.map(x => `<a href="#a-${x.k}" data-ah-hit>${CH.ic(x.i)}<span>${x.l}</span></a>`).join('')
      + ppl.map(p => `<button type="button" data-ah-people="${p[0]}">${CH.ic('search')}<span>${p[1]} “<b>${esc(String(q).trim())}</b>”</span></button>`).join('')
      || `<p class="mute">${T('কিছু পাওয়া যায়নি', 'Nothing found')}</p>`;
    box.hidden = false;
  };
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('[data-ah-find]')) findNow(e.target.value); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-ah-find]')) { const f = document.querySelector('[data-ah-res] a, [data-ah-res] button'); if (f) { e.preventDefault(); f.click(); } } });
  document.addEventListener('click', e => {
    const pb = e.target.closest && e.target.closest('[data-ah-pin]');
    if (pb) { e.preventDefault(); togglePin(pb.getAttribute('data-ah-pin')); if (PX.refresh) PX.refresh(); return; }
    const pp = e.target.closest && e.target.closest('[data-ah-people]');
    if (pp) { const k = pp.getAttribute('data-ah-people'), inp = document.querySelector('[data-ah-find]'), q = inp ? inp.value.trim() : '';
      if (S[k]) { S[k].q = q; S[k].page = 1; S[k].status = 'all'; reset(k); }
      location.hash = k === 'teachers' ? '#a-applications' : '#a-students'; }
  });

  const homeView = () => {
    const r = need('summary'); if (r.html) return r.html; const d = r.d, m = d.money, K = PX.ui.kpi, card = PX.ui.card;
    const kpis = [m && K(T('মোট কালেকশন', 'Gross revenue'), money(m.gross), T('সফল লাইভ পেমেন্ট', 'successful live payments') + (m.partial ? ' (১০০০+)' : ''), 'ok'),
      m && K(T('অপেক্ষমাণ পেমেন্ট', 'Pending payments'), num(m.pending), T('লাইভ', 'live'), m.pending ? 'warn' : ''),
      d.students != null && K(T('স্টুডেন্ট', 'Students'), num(d.students)), d.courses != null && K(T('লাইভ কোর্স', 'Live courses'), num(d.courses)), d.teachers != null && K(T('মেন্টর', 'Mentors'), num(d.teachers))].filter(Boolean).join('');
    const work = [d.applications != null && [T('মেন্টর আবেদন', 'Mentor applications'), d.applications, 'applications'], m && [T('অপেক্ষমাণ পেমেন্ট', 'Pending payments'), m.pending, 'payments']].filter(Boolean);
    const workCard = work.length ? card(T('অপেক্ষমাণ কাজ', 'Pending work'), work.map(w => `<div class="adm-work"><b>${w[0]}</b>${chip(num(w[1]), w[1] ? 'warn' : 'ok')}<a class="btn btn-o btn-sm" href="#a-${w[2]}">${T('খুলুন', 'Open')}</a></div>`).join('')) : '';
    const recent = m ? card(T('সাম্প্রতিক পেমেন্ট', 'Recent payments'), m.recent.length ? payTbl(m.recent) : `<p class="mute">${T('কিছু নেই', 'Nothing yet')}</p>`) : '';
    const share = m ? card(T('মেন্টরভিত্তিক আয় (কোম্পানি বনাম মেন্টর)', 'Mentor-wise earnings (company vs mentor)'), `<p class="mute">${T('এখনো চালু হয়নি।', 'Not active yet.')}</p>`) : '';
    /* the control room first (what waits, search, pins, every part of the panel as a tile), the numbers after it */
    return controlRoom(d) + `<div class="kpis">${kpis}</div>${sourcesCard()}${recent}${share}`;
  };
  const profileView = lv => PX.ui.card(T('আমার প্রোফাইল', 'My profile'), `<dl class="adm-kv">${kv(T('নাম', 'Name'), esc(A.user.name))}${kv(T('ইমেইল', 'Email'), esc(A.user.email))}${kv(T('অ্যাডমিন স্তর', 'Admin level'), esc(lv))}</dl><p class="mute">${T('নাম ও ইমেইল আপনার Google অ্যাকাউন্ট থেকে আসে।', 'Name and e-mail come from your Google account.')}</p>`);

  /* ---------- pages that are not active yet: the original layout, no sample data, nothing clickable except tabs and links ---------- */
  const FREE = ['tab', 'go', 'side', 'close', 'admsync'];   /* admsync = "try again" after a failed load */
  let wiped = false;
  const wipe = () => {
    const D = PX.DB; if (wiped || !D) return; wiped = true;
    ['crm', 'pays', 'enr', 'free', 'freeIn', 'reviews', 'quizzes', 'posts', 'resched', 'announcements', 'newCourses', 'apps', 'payouts', 'coupons', 'refS', 'refT', 'tickets', 'employees', 'tgroups', 'blogReq', 'badges', 'inst', 'audit', 'outbox', 'offList'].forEach(k => { if (Array.isArray(D[k])) D[k].length = 0; });
    D.refAll = { s: [], t: [] };   /* otherwise the referral page makes up sample names the first time it opens */
    ['sess', 'blocked', 'att', 'scores', 'extra', 'recs', 'files', 'chats', 'banned', 'off', 'notes', 'dm', 'payAcc', 'prof', 'curr'].forEach(k => { if (D[k]) Object.keys(D[k]).forEach(x => { delete D[k][x]; }); });
  };
  const switchOff = root => {
    root.querySelectorAll('[data-pa],[data-pc],[data-pi],[data-pf],[data-act]').forEach(el => { if (FREE.includes(el.dataset.pa)) return; ['data-pa', 'data-pc', 'data-pi', 'data-pf', 'data-act'].forEach(x => el.removeAttribute(x)); if (el.tagName === 'A') el.setAttribute('aria-disabled', 'true'); });
    root.querySelectorAll('button,input,select,textarea').forEach(el => {
      if (el.tagName === 'BUTTON' && (FREE.includes(el.dataset.pa))) return;
      el.setAttribute('disabled', '');
      if (el.tagName === 'INPUT') { el.removeAttribute('checked'); if (!/^(checkbox|radio|button|submit|color|range|file|hidden)$/.test(el.type)) el.setAttribute('value', ''); }
      if (el.tagName === 'TEXTAREA') el.textContent = '';
    });
  };
  /* render a fully-wired real page (defined via portal-admin-real.js page()) inside the shell, with no demo note or disabled buttons */
  const liveBody = (sec, arg) => { try { const t = document.createElement('template'); t.innerHTML = fullView('a', sec, arg); const b = t.content.querySelector('.pt-body'); return b ? b.innerHTML : ''; } catch (e) { console.error('admin page', sec, e); return ''; } };
  const offView = (sec, arg) => {
    const note = `<div class="alert warn"><div><b>${T('এই পেজটি এখনো চালু হয়নি', 'This page is not active yet')}</b><p>${T('এটি প্যানেলের নকশা। এখানে কোনো তথ্য সেভ হয় না, তাই বোতামগুলো বন্ধ রাখা হয়েছে।', 'This is the panel layout. Nothing is saved here yet, so the buttons are switched off.')}</p></div></div>`;
    try {
      const t = document.createElement('template'); t.innerHTML = fullView('a', sec, arg);
      const body = t.content.querySelector('.pt-body'); switchOff(body);
      return `${note}<div class="adm-off">${body.innerHTML}</div>`;
    } catch (e) { console.error('admin page', sec, e); return note; }
  };

  /* ---------- shell (same look as the other portals) ---------- */
  let last = '';
  PX.adminLive = (sec, arg) => {
    wipe();
    const lv = { super: T('সুপার অ্যাডমিন', 'Super admin'), accounts: T('অ্যাকাউন্টস', 'Accounts'), academic: T('একাডেমিক', 'Academic'), dev: T('ডেভেলপমেন্ট', 'Development') }[A.level] || '';
    PX.S.role = 'a'; PX.S.level = PX.DB.levels[A.level] ? A.level : 'dev';
    sec = sec || 'home';
    if (sec === 'subs') sec = 'payments';   /* সাবস্ক্রিপশন আর পেমেন্ট এখন একটাই সেকশন */
    const nav = navNow();   /* the pages, under their headings (regroup above) */
    const has = x => x.k === sec || (x.also || []).includes(sec);
    /* a nav entry is either a page or a collapsible group of pages (the configuration ones) */
    const flat = [].concat(...nav.map(x => (x.group ? x.items : [x])));
    const cur = flat.find(has);
    const SY = PX.adminSync, synced = !!(SY && SY.handles(sec));
    if (synced && sec !== last && !SY.handles(last)) SY.enter();   /* coming from another part: load fresh */
    if (sec !== last) { last = sec; const src = { home: 'summary', applications: 'teachers', students: 'students', payments: 'payments' }[sec]; if (src && !S[src].loading) reset(src); }
    let body;
    if (!A.level) body = msg(T('অ্যাডমিন স্তর ঠিক করা হয়নি', 'No admin level set'), T('মালিককে আপনার স্তর ঠিক করতে বলুন।', 'Ask the owner to set your level.'));
    else if (LIVE.includes(sec) && synced) body = !can(sec) ? NOACCESS() : SY.render(sec, () => (sec === 'students' ? studentsView() : PX.adminReal.manualCard() + paymentsView() + PX.adminReal.subsStatus()));   /* real list plus what the admin saves about it */
    else if (LIVE.includes(sec)) body = !can(sec) ? NOACCESS() : sec === 'home' ? homeView() : sec === 'applications' ? applicationsView() : sec === 'demo' ? (PX.demoAdmin ? PX.demoAdmin() : '') : sec === 'affiliates' ? (PX.affAdmin ? PX.affAdmin() : '') : sec === 'professionals' ? (PX.proAdmin ? PX.proAdmin() : '') : sec === 'webinars' ? (PX.webAdmin ? PX.webAdmin() : '') : sec === 'video' ? (PX.videoAdmin ? PX.videoAdmin() : '') : (sec === 'analytics' || sec === 'classes') ? liveBody(sec, arg) : profileView(lv);
    else if (synced) body = !cur || !SY.allowed(sec) ? NOACCESS() : (sec === 'reviews' ? classReviewsCard() : '') + SY.render(sec, () => { const t = document.createElement('template'); t.innerHTML = fullView('a', sec, arg); return t.content.querySelector('.pt-body').innerHTML; });
    else body = !cur ? NOACCESS() : offView(sec, arg);
    const title = cur ? String(cur.l) : sec === 'profile' ? T('আমার প্রোফাইল', 'My profile') : T('অ্যাডমিন প্যানেল', 'Admin panel');
    PX.S.sec = sec; PX.S.title = title;
    const soon = x => (LIVE.includes(x.k) || (PX.adminSync && PX.adminSync.handles(x.k)) ? '' : `<small class="adm-soon">${T('শিগগির', 'Soon')}</small>`);
    return `<div class="pt pt-a ${PX.S.collapsed ? 'pt-collapsed' : ''}"><aside class="pt-side ${PX.S.side ? 'open' : ''}" id="pt-side">
      <a class="pt-logo" href="#home"><img src="img/logo.png" alt="Chaatro.com" width="400" height="120"></a>
      <nav aria-label="admin">${nav.map(x => {
        const link = y => `<a href="#a-${y.k}" ${y === cur ? 'aria-current="page"' : ''}>${CH.ic(y.i)}<span>${y.l}</span>${soon(y)}</a>`;
        if (!x.group) return link(x);
        /* open when the admin opened it, or when the page they are on lives inside it */
        const inside = x.items.some(has);        /* one of its pages is the page we are on */
        const open = inside || (PX.S.navOpen || {})[x.group] === true;
        return `<div class="pt-grp ${open ? 'open' : ''} ${inside ? 'here' : ''}">
          <button type="button" class="pt-grp-h" data-pgrp="${x.group}" aria-expanded="${open ? 'true' : 'false'}">
            ${CH.ic(x.i)}<span>${x.l}</span><span class="ic-caret">${CH.ic('right')}</span>
          </button>
          <div class="pt-grp-i" ${open ? '' : 'hidden'}>${x.items.map(link).join('')}</div>
        </div>`;
      }).join('')}</nav>
      <div class="pt-foot"><a href="#home">${T('সাইটে ফিরুন', 'Back to site')}</a><a href="#home" data-act="logout">${T('লগআউট', 'Log out')}</a></div></aside>
      <div class="pt-main"><header class="pt-top"><button class="burger pt-burger" data-pa="side" aria-label="menu">${CH.ic('menu')}</button><h1>${title}</h1><div class="pt-tools"><button class="lang" data-act="lang">${CH.ic('globe')}<span>${bn() ? 'EN' : 'বাংলা'}</span></button>${window.CHUM ? CHUM.html(A.user.name, A.user.email, 32) : `<span class="pt-user"><span class="av" style="--s:32px;--c:#8C52FF">${esc(String(A.user.name || 'A').charAt(0).toUpperCase())}</span><b title="${esc(A.user.email || '')}">${esc(A.user.name || A.user.email || '')}</b></span>`}</div></header>
      <div class="pt-body">${body}</div></div>${PX.S.side ? '<div class="pt-scrim" data-pa="side"></div>' : ''}</div>`;
  };
  /* second lock on the pages that are not active: no action of the original panel can run for a real admin */
  ['click', 'submit', 'change', 'input'].forEach(type => document.addEventListener(type, e => {
    if (!(A.user && A.role === 'admin' && /^#a(-|$)/.test(location.hash)) || !e.target.closest) return;
    if (PX.adminSync && PX.adminSync.ready((location.hash.match(/^#a-([a-z0-9]+)/) || [])[1] || '')) return;   /* these pages save to the database */
    if (['analytics', 'classes'].includes((location.hash.match(/^#a-([a-z0-9]+)/) || [])[1] || '')) return;   /* custom live pages with their own server calls */
    const el = e.target.closest(type === 'click' ? '[data-pa]' : type === 'submit' ? 'form[data-pf]' : '[data-pc],[data-pi]');
    if (!el || (type === 'click' && FREE.includes(el.dataset.pa))) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true));

  /* ---------- events ---------- */
  document.addEventListener('submit', async e => {
    const rf = e.target.closest('form[data-ad-form=refund]');
    if (rf) {
      e.preventDefault(); e.stopPropagation();
      const el = rf.elements, er = rf.querySelector('[data-rf-err]'), btn = rf.querySelector('button[type=submit]');
      const reason = String(el.reason.value || '').trim();
      if (reason.length < 3) { if (er) er.textContent = T('রিফান্ডের কারণ লিখুন।', 'Please write the reason for the refund.'); return; }
      btn.disabled = true;
      const part = rf.querySelector('input[name=mode]:checked').value === 'part';
      const r = await api('/api/admin/orders', { op: 'refund', txn: rf.dataset.txn, percent: part ? Number(el.pct.value) : 100, reason, ref: el.ref.value, note: el.note.value });
      btn.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { PX.closeModal(); A.notify(T('রিফান্ড সম্পন্ন। আয় থেকে বাদ গেছে।', 'Refund recorded. The amount is off the revenue.'), false); S.payments.data = null; S.summary.data = null; PX.refresh(); }
      else if (er) er.textContent = r.j && r.j.code === 'NEEDS_SQL' ? T('ডাটাবেসে রিফান্ডের SQL এখনও চালানো হয়নি (supabase/refunds.sql)।', 'The refund SQL has not been run on the database yet (supabase/refunds.sql).') : r.j && r.j.code === 'NOTHING_LEFT' ? T('এই পেমেন্টের সব টাকা আগেই ফেরত দেওয়া হয়েছে।', 'This payment has already been refunded in full.') : r.j && r.j.code === 'NOT_PAID' ? T('এই পেমেন্ট এখন আর সফল অবস্থায় নেই।', 'This payment is no longer in the paid state.') : r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.') : T('রিফান্ড করা যায়নি। আবার চেষ্টা করুন।', 'Could not refund. Please try again.');
      return;
    }
    const f = e.target.closest('form[data-ad=search],form[data-ad=find]'); if (!f) return; e.preventDefault(); e.stopPropagation();
    const s = S[f.dataset.k] || S.students, el = f.elements;
    const day = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
    s.q = String((el.q && el.q.value) || '').trim().slice(0, 80);
    s.from = day(el.from && el.from.value); s.to = day(el.to && el.to.value);
    if (s.from && s.to && s.from > s.to) { const x = s.from; s.from = s.to; s.to = x; }
    const sz = parseInt((el.size && el.size.value) || '', 10); if (PX.ui.SIZES.includes(sz)) s.size = sz;
    s.page = 1; s.data = null; s.err = ''; s.open = {}; PX.refresh();
  }, true);
  /* the refund form: switch full / partial, and show the money that will go back */
  const rfCalc = f => { const paid = +f.dataset.paid || 0, done = +f.dataset.done || 0, part = f.querySelector('input[name=mode]:checked').value === 'part', pct = +f.elements.pct.value;
    f.querySelector('.rf-pct').hidden = !part; f.querySelector('[data-rf-p]').textContent = pct;
    const give = part ? Math.min(Math.max(0, paid - done), Math.round(paid * pct) / 100) : Math.max(0, paid - done);
    f.querySelector('[data-rf-amt]').textContent = T('ফেরত যাবে: ', 'Amount to refund: ') + money(give) + (done ? ' (' + T('আগে ফেরত: ', 'already refunded: ') + money(done) + ')' : ''); };
  document.addEventListener('change', e => {
    const t = e.target; if (!t || !t.matches || !t.matches('select[data-adf]')) return;
    if (t.dataset.k === 'payments') {   /* Subscriptions & payments filters: status, course, teacher, payment type */
      const p = S.payments, f = t.dataset.adf; if (p.loading) return;
      if (f === 'status') p.status = t.value || 'all'; else if (f === 'cid' || f === 'tid' || f === 'plan' || f === 'source') p[f] = t.value;
      p.page = 1; p.data = null; p.err = ''; PX.refresh(); return;
    }
    if (t.dataset.adf === 'source') { const s2 = S[t.dataset.k || 'students']; if (s2.loading) return; s2.source = t.value; s2.page = 1; s2.data = null; s2.err = ''; PX.refresh(); return; }
    const s = S.students; if (t.dataset.adf === 'course') { s.course = t.value; s.sec = ''; } else s.sec = t.value;
    s.page = 1; s.data = null; s.err = ''; s.open = {}; PX.refresh();
  });
  document.addEventListener('input', e => { const f = e.target.closest('form[data-ad-form=refund]'); if (f) rfCalc(f); });
  document.addEventListener('change', e => { const f = e.target.closest('form[data-ad-form=refund]'); if (f) rfCalc(f); });
  /* ---------- sections: add a batch to any live course, or change one ---------- */
  const secOpen = (id, edit) => {
    const c = edit ? (COURSES || []).find(x => x.id === id) : null, ds = c ? (c.days || []) : [], tm = c && c.time ? (typeof c.time === 'object' ? (c.time.en || c.time.bn) : c.time) : '';
    const m = /^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/.exec(String(tm).trim()); let t24 = '';
    if (m) { let h = +m[1]; if (m[3]) h = h % 12 + (/[Pp]/.test(m[3]) ? 12 : 0); t24 = String(h).padStart(2, '0') + ':' + m[2]; }
    const DN = { sat: ['শনি', 'Sat'], sun: ['রবি', 'Sun'], mon: ['সোম', 'Mon'], tue: ['মঙ্গল', 'Tue'], wed: ['বুধ', 'Wed'], thu: ['বৃহ', 'Thu'], fri: ['শুক্র', 'Fri'] };
    PX.modal(edit ? T('সেকশন সম্পাদনা', 'Edit section') : T('নতুন সেকশন যোগ', 'Add a section'), `<div class="fld"><label>${T('ক্লাসের দিন', 'Class days')}</label><div class="ck-g">${Object.keys(DN).map(d => `<label class="ck"><input type="checkbox" data-secday value="${d}" ${ds.includes(d) ? 'checked' : ''}><span>${T(DN[d][0], DN[d][1])}</span></label>`).join('')}</div></div>
      <div class="row"><div class="fld"><label for="sec-time">${T('ক্লাসের সময়', 'Class time')}</label><input id="sec-time" type="time" value="${esc(t24)}"></div><div class="fld"><label for="sec-start">${T('শুরুর তারিখ', 'Start date')}</label><input id="sec-start" type="date" value="${esc((c && c.start) || '')}"></div></div>
      <div class="row"><div class="fld"><label for="sec-time2">${T('একই দিনে ২য় ক্লাস (ঐচ্ছিক)', '2nd class on the same day (optional)')}</label><input id="sec-time2" type="time" value="${esc(((c && c.slots2) && Object.values(c.slots2)[0]) || '')}"></div></div>
      <p class="soft sm">${T('সেকশন সাথে সাথে লাইভ হয়। দাম ও বিবরণ কোর্সের মতোই থাকে।', 'The section goes live at once. Its price and words are the same as the course.')}</p><small class="err" id="sec-err" role="alert"></small>
      <button class="btn btn-p btn-block" type="button" data-ad="secsave" data-id="${esc(id)}" data-edit="${edit ? 1 : ''}">${T('সেভ করুন', 'Save')}</button>`);
  };
  /* delete a section: never the first one (that is the course itself; it has no such button), never one with students.
     The server decides (server/sections.js); this box asks first and says plainly why a section cannot go. */
  const secDelErr = j => { const c = j && j.code, k = j && j.students;
    return c === 'HAS_STUDENTS' ? T('এই সেকশনে ' + num(k || 0) + ' জন স্টুডেন্ট আছে, তাই এটি মোছা যাবে না।', 'This section has ' + (k || 0) + (k === 1 ? ' student' : ' students') + ', so it cannot be deleted.')
      : c === 'IN_BUNDLE' ? T('এই সেকশনটি একটি বান্ডেলে আছে। আগে বান্ডেল থেকে সরান।', 'This section is part of a bundle. Take it out of the bundle first.')
      : c === 'DEFAULT_SECTION' ? T('প্রথম (ডিফল্ট) সেকশন মোছা যায় না।', 'The first (default) section cannot be deleted.')
      : c === 'NOT_FOUND' ? T('সেকশনটি পাওয়া যায়নি। পেজ রিফ্রেশ করুন।', 'That section was not found. Reload the page.')
      : c === 'FORBIDDEN' ? T('সেকশন মোছার অনুমতি শুধু সুপার ও একাডেমিক অ্যাডমিনের।', 'Only Super and Academic admins can delete a section.')
      : c === 'VIEW_ONLY' ? T('“View as” অবস্থায় কিছু বদলানো যায় না।', 'Nothing can be changed while viewing as someone else.')
      : T('মোছা যায়নি। আবার চেষ্টা করুন।', 'Could not delete it. Please try again.'); };
  const secDelAsk = id => {
    const c = (COURSES || []).find(x => x.id === id); if (!c || !c.parent) return;
    const tt = c.title, name = esc(tt && typeof tt === 'object' ? (bn() ? tt.bn || tt.en : tt.en || tt.bn) : tt) + ' · ' + T('সেকশন', 'Section') + ' ' + num(c.secNo), k = PX.roster(c.id).length;
    PX.modal(T('সেকশন মুছুন', 'Delete section'), `<p><b>${name}</b></p>` + (k > 0
      ? `<p class="err" data-secdel-no>${esc(secDelErr({ code: 'HAS_STUDENTS', students: k }))}</p><p class="soft sm">${T('স্টুডেন্টদের পেমেন্ট ও ক্লাস এই সেকশনের সাথে যুক্ত, তাই সেকশনটি রাখতে হবে।', 'The students\' payments and classes belong to this section, so it has to stay.')}</p>`
      : `<p>${T('এই সেকশনটি সব তালিকা থেকে সরে যাবে, আর এর আজ ও সামনের ক্লাসগুলো মুছে যাবে। কোর্স ও বাকি সেকশনগুলো যেমন আছে তেমনই থাকবে। এটি ফেরানো যাবে না।', 'This section goes off every list, and its classes from today on are removed. The course and its other sections stay as they are. This cannot be undone.')}</p>
        <small class="err" id="secdel-err" role="alert"></small><button class="btn btn-p btn-block" type="button" data-ad="secdelgo" data-id="${esc(id)}">${T('হ্যাঁ, সেকশনটি মুছুন', 'Yes, delete this section')}</button>`));
  };
  const secDelGo = async b => {
    const id = b.dataset.id, er = document.getElementById('secdel-err'); b.disabled = true; if (er) er.textContent = '';
    const r = await api('/api/admin/sections', { op: 'delete', id });
    if (r.status === 200 && r.j && r.j.ok) { const i = (COURSES || []).findIndex(x => x.id === id); if (i >= 0) COURSES.splice(i, 1); PX.closeModal(); A.notify(T('সেকশন মুছে ফেলা হয়েছে।', 'The section has been deleted.'), false); PX.refresh(); return; }
    b.disabled = false; if (er) er.textContent = secDelErr(r.j);
  };
  const secSave = async b => {
    const days = [...document.querySelectorAll('#pmodal [data-secday]:checked')].map(x => x.value), time = (document.getElementById('sec-time') || {}).value || '', start = (document.getElementById('sec-start') || {}).value || '';
    const er = document.getElementById('sec-err'), say = x => { if (er) er.textContent = x; };
    if (!days.length) return say(T('ক্লাসের অন্তত একটা দিন বেছে নিন', 'Pick at least one class day'));
    if (!time || !start) return say(T('সময় ও শুরুর তারিখ দিন', 'Enter the time and the start date'));
    const time2 = (document.getElementById('sec-time2') || {}).value || '', slots2 = {}; if (time2) days.forEach(d => { slots2[d] = time2; });
    const edit = !!b.dataset.edit, r = await api('/api/admin/sections', edit ? { op: 'edit', id: b.dataset.id, data: { days, time, start, slots2 } } : { op: 'add', parent: b.dataset.id, data: { days, time, start, slots2 } });
    if (r.status === 200 && r.j && r.j.ok) { PX.closeModal(); A.notify(T('সেকশন সেভ হয়েছে। পেজ রিফ্রেশ করলে তালিকায় দেখা যাবে।', 'Section saved. Reload the page to see it in the list.'), false); return; }
    const c = r.j && r.j.code; say(c === 'BAD_SECOND' ? T('২য় ক্লাস প্রথম ক্লাস শেষ হওয়ার অন্তত ৩০ মিনিট পরে শুরু হতে হবে', 'The 2nd class must start at least 30 minutes after the 1st class ends') : c === 'BAD_START' ? T('শুরুর তারিখ আজ বা তার পরে হতে হবে', 'The start date must be today or later') : c === 'TOO_MANY' ? T('এই কোর্সে আর সেকশন যোগ করা যাবে না', 'No more sections can be added') : c === 'COURSE_OFF' ? T('কোর্সটি বন্ধ আছে', 'The course is switched off') : r.status === 403 ? T('অনুমতি নেই', 'Not allowed') : T('সেভ হয়নি। আবার চেষ্টা করুন।', 'Could not save. Try again.'));
  };
  document.addEventListener('click', async e => {
    if (e.target.closest('.pt-a .pt-side nav a')) PX.S.side = false;   /* phones: close the menu after choosing a page */
    const b = e.target.closest('[data-ad]'); if (!b || b.tagName === 'FORM') return;
    const a = b.dataset.ad, k = b.dataset.k, s = S[k];
    if (a === 'clear' || a === 'findclr') { const t = s || S.students; t.q = ''; t.from = ''; t.to = ''; t.page = 1; t.data = null; t.err = ''; t.open = {}; PX.refresh(); }
    else if (a === 'payclr') { const p = S.payments; Object.assign(p, { status: 'all', cid: '', tid: '', plan: '', q: '', from: '', to: '', page: 1, data: null, err: '' }); PX.refresh(); }
    else if (a === 'secadd' || a === 'secedit') secOpen(b.dataset.id, a === 'secedit');
    else if (a === 'secdel') secDelAsk(b.dataset.id);
    else if (a === 'secdelgo') secDelGo(b);
    else if (a === 'secsave') secSave(b);
    else if (a === 'retry') { s.data = null; s.err = ''; PX.refresh(); }
    else if (a === 'page') { const p = parseInt(b.dataset.p, 10); if (p >= 1) { s.page = p; s.data = null; s.open = {}; PX.refresh(); window.scrollTo(0, 0); } }
    else if (a === 'filter') { if (!s.loading) { s.status = b.dataset.v; s.page = 1; reset(k); PX.refresh(); } }
    else if (a === 'toggle') { s.open[b.dataset.id] = !s.open[b.dataset.id]; PX.refresh(); }
    else if (a === 'repend') {
      b.disabled = true; const t0 = b.textContent; b.textContent = T('যাচাই চলছে…', 'Checking…');
      const r = await api('/api/admin/orders', { op: 'recheck' });
      b.disabled = false; b.textContent = t0;
      if (r.status === 200 && r.j && r.j.ok) {
        const j = r.j;
        A.notify(!j.checked ? T('যাচাই করার মতো অপেক্ষমাণ পেমেন্ট নেই।', 'There is no pending payment to check.')
          : T(num(j.checked) + 'টি যাচাই হয়েছে — ' + num(j.paid) + 'টি সফল, ' + num(j.failed) + 'টি ব্যর্থ/বাতিল।', j.checked + ' checked — ' + j.paid + ' paid, ' + j.failed + ' failed/cancelled.')
          + (j.mismatched ? ' ' + T(num(j.mismatched) + 'টির টাকার অঙ্ক মেলেনি — দেখে নিন।', j.mismatched + ' had a mismatched amount — please check.') : ''), !!j.mismatched);
        S.payments.data = null; S.summary.data = null; PX.refresh();
      } else A.notify(r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.') : T('যাচাই করা যায়নি। আবার চেষ্টা করুন।', 'Could not check. Please try again.'), true);
    }
    else if (a === 'refundask') {
      const txn = b.dataset.txn, o = ((S.payments.data && S.payments.data.orders) || []).concat((S.summary.data && S.summary.data.money && S.summary.data.money.recent) || []).find(x => x.txn === txn); if (!o) return;
      PX.modal(T('রিফান্ড করবেন?', 'Refund this payment?'),
        `<p><b>${esc(o.name || '—')}</b> · ${esc(o.product || '')} · <b>${money(o.amount)}</b></p>
        <p class="soft">${T('রিফান্ডের টাকা মোট আয়, কোর্সের আয় ও মেন্টরের আয় থেকে বাদ যাবে। ফুল রিফান্ডে স্টুডেন্টের কোর্স অ্যাক্সেসও বন্ধ হবে; পার্শিয়ালে কোর্স চালু থাকবে। এটা ফেরানো যাবে না।', 'The refunded amount is taken off total revenue, the course revenue and the mentor earnings. A full refund also ends the student’s access to the course; a partial refund keeps it. This cannot be undone.')}</p>
        <form data-ad-form="refund" data-txn="${esc(txn)}" data-paid="${Number(o.amount) || 0}" data-done="${Number(o.refund && o.refund.amount) || 0}" class="fgrid">
          <div class="fld rf-mode"><label><input type="radio" name="mode" value="full" checked> ${T('ফুল রিফান্ড (পুরো টাকা)', 'Full refund (the whole amount)')}</label><label><input type="radio" name="mode" value="part"> ${T('পার্শিয়াল রিফান্ড (শতাংশ)', 'Partial refund (percentage)')}</label></div>
          <div class="fld rf-pct" hidden><label>${T('কত শতাংশ ফেরত?', 'What percentage to refund?')} <b data-rf-p>50</b>%</label><input type="range" name="pct" min="1" max="100" value="50"></div>
          <p class="rf-amt"><b data-rf-amt></b></p>
          <div class="fld"><label>${T('রিফান্ডের কারণ', 'Reason for the refund')} <b class="rq">*</b></label><input name="reason" maxlength="300" required></div>
          <div class="fld"><label>${T('রেফারেন্স আইডি (গেটওয়ে / ব্যাংক রিফান্ড আইডি)', 'Reference ID (gateway / bank refund ID)')}</label><input name="ref" maxlength="120"></div>
          <div class="fld"><label>${T('নোট', 'Note')}</label><textarea name="note" rows="3" maxlength="1000"></textarea></div>
          <small class="err" data-rf-err role="alert"></small>
          <div class="btns adm-confirm"><button class="btn btn-o" type="button" data-pa="close">${T('ফিরে যান', 'Go back')}</button><button class="btn btn-p" type="submit">${T('রিফান্ড নিশ্চিত করুন', 'Confirm refund')}</button></div>
        </form>`);
      const rf0 = document.querySelector('form[data-ad-form=refund]'); if (rf0) rfCalc(rf0);
    }
    else if (a === 'crevtab') { S.crev.status = b.dataset.v; S.crev.data = null; S.crev.err = ''; PX.refresh(); }
    else if (a === 'crevretry') { S.crev.data = null; S.crev.err = ''; PX.refresh(); }
    else if (a === 'crevok' || a === 'crevno' || a === 'crevwait') {
      b.disabled = true;
      const decision = a === 'crevok' ? 'approved' : a === 'crevno' ? 'rejected' : 'pending';
      const r = await api('/api/admin/sessions', { op: 'reviewdecide', id: b.dataset.id, decision });
      b.disabled = false;
      if (r.status === 200 && r.j && r.j.ok) { S.crev.data = null; A.notify(decision === 'approved' ? T('রিভিউটি অনুমোদিত হয়েছে — এখন সাইটে দেখাবে।', 'Review approved — it now shows on the site.') : decision === 'rejected' ? T('রিভিউটি বাতিল করা হয়েছে।', 'Review rejected.') : T('আবার অপেক্ষমাণ করা হলো।', 'Moved back to pending.'), false); PX.refresh(); }
      else A.notify(r.status === 403 ? T('এই কাজের অনুমতি নেই।', 'You are not allowed to do this.') : T('করা যায়নি। আবার চেষ্টা করুন।', 'Could not do this. Please try again.'), true);
    }
    else if (a === 'stuview') { stuProfile(b.dataset.id); }
    else if (a === 'viewas') {
      if (b.disabled) return;
      /* edit mode changes a real account: the first press only arms the button, the second one within 6 seconds starts it */
      if (b.dataset.edit && !b.dataset.armed) { const old = b.innerHTML; b.dataset.armed = '1'; b.classList.add('is-armed'); b.textContent = T('নিশ্চিত? পরিবর্তনগুলো আসল হবে। আবার চাপুন', 'Sure? The changes will be real. Press again');
        setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.classList.remove('is-armed'); b.innerHTML = old; } }, 6000); return; }
      b.disabled = true;
      const r = await A.startViewAs(b.dataset.uid, !!b.dataset.edit);
      if (!r.ok) { b.disabled = false; A.notify(r.code === 'FORBIDDEN' ? T('শুধু সুপার অ্যাডমিন এটা করতে পারেন।', 'Only a super admin can do this.') : r.code === 'NOT_EDITABLE' ? T('এডিট মোড শুধু মেন্টরের অ্যাকাউন্টের জন্য।', 'Edit mode is for a mentor\'s account only.') : r.code === 'NOT_VIEWABLE' ? T('এই অ্যাকাউন্ট দেখা যায় না।', 'This account cannot be viewed.') : T('অ্যাকাউন্টটি খোলা যায়নি। আবার চেষ্টা করুন।', 'Could not open the account. Please try again.'), true); }
    }
    else if (a === 'ask') askDecision(b.dataset.id, b.dataset.d);
    else if (a === 'decide') decide(b, b.dataset.id, b.dataset.d);
    else if (a === 'file') {
      const w = window.open('', '_blank');   /* opened first so the browser does not block the pop-up */
      const r = await api('/api/admin/file?path=' + encodeURIComponent(b.dataset.path));
      if (r.status === 200 && r.j && r.j.ok && w) { w.opener = null; w.location = r.j.url; }
      else { if (w) w.close(); A.notify(r.status === 403 ? T('এই ফাইল দেখার অনুমতি নেই।', 'You are not allowed to open this file.') : T('ফাইল খোলা যায়নি। আবার চেষ্টা করুন।', 'Could not open the file. Please try again.')); }
    }
  });
  window.addEventListener('hashchange', () => { if (document.getElementById('pmodal')) PX.closeModal(); });
  /* sign-out or user change: drop everything that was loaded */
  window.addEventListener('chauth', () => { if (!A.user || A.role !== 'admin') { Object.keys(S).forEach(k => { reset(k); S[k].open = {}; S[k].page = 1; }); S.students.q = ''; S.payments.status = 'all'; S.teachers.status = 'all'; last = ''; } });
})();
