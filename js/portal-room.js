/* The "course room", shared by the student and the teacher portals: the files of a course, its group messages
   (teacher + enrolled students, with an optional file up to 5 MB) and the Messages page that lists every course
   with its message count. All data goes through the portal's own endpoint (PX.room.use registers it); the server
   re-checks that the user belongs to the course before it sends or stores anything. */
(function () {
  'use strict';
  const A = window.CHAUTH, PX = window.PX; if (!A || !PX || !PX.ui) return;
  const UI = PX.ui, MAX = 5 * 1048576;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = x => (window.CH ? CH.num(x) : String(x));
  const fd = s => (PX.fd ? PX.fd(s) : esc(s));
  const EXT = /\.(pdf|docx?|pptx?|xlsx?|jpe?g|png|webp|txt|zip)$/i;
  const ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.txt,.zip';
  const size = b => { b = +b || 0; return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
  const kindOf = p => { const m = /\.([a-z0-9]{2,5})$/i.exec(String(p || '')); return m ? m[1].toUpperCase() : ''; };   /* the real file type, from the stored path */
  const calls = {};                       /* portal letter -> (body) => Promise<{status, j}> */
  const letter = () => (A.letter ? A.letter() : (A.role === 'teacher' ? 't' : 's'));
  const call = body => (calls[letter()] ? calls[letter()](body) : Promise.resolve({ status: 0, j: null }));
  const ok = r => r && r.status === 200 && r.j && r.j.ok;
  const R = {};                           /* course id -> { d:{role,files,messages}, l, e } */
  const C = { d: null, l: false, e: '' }; /* message counts of all my courses */
  const room = cid => R[cid] || (R[cid] = { d: null, l: false, e: '' });
  const seenKey = () => 'chaatro_seen:' + ((A.user && A.user.id) || '');
  const seen = () => { try { return JSON.parse(localStorage.getItem(seenKey()) || '{}') || {}; } catch (e) { return {}; } };
  const markSeen = cid => { try { const s = seen(); s[cid] = new Date().toISOString(); localStorage.setItem(seenKey(), JSON.stringify(s)); } catch (e) {} if (C.d && C.d[cid]) C.d[cid].fresh = 0; };
  const when = iso => { try { const d = new Date(new Date(iso).getTime() + 6 * 3600000); const h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, '0'); return fd(d.toISOString().slice(0, 10)) + ' · ' + n((h % 12) || 12) + ':' + n(m) + (h < 12 ? ' AM' : ' PM'); } catch (e) { return ''; } };

  const fileLink = (cid, f) => `<button type="button" class="rm-file" data-rm="dl" data-cid="${esc(cid)}" data-path="${esc(f.path)}">📎 <span>${esc(f.name)}</span> <small>${size(f.size)}</small></button>`;
  const msgHtml = (cid, m) => `<div class="rm-msg ${m.mine ? 'me' : ''} ${m.role === 't' ? 'tch' : ''}"><small>${m.mine ? T('আপনি', 'You') : esc(m.name || T('সদস্য', 'Member'))}${m.role === 't' ? ' · ' + T('মেন্টর', 'Mentor') : ''} · ${when(m.at)}</small>${m.body ? `<p>${esc(m.body)}</p>` : ''}${m.file ? fileLink(cid, m.file) : ''}</div>`;
  const listHtml = (cid, ms) => (ms.length ? ms.map(m => msgHtml(cid, m)).join('') : UI.empty(T('এখনো কোনো মেসেজ নেই। প্রথম মেসেজটি লিখুন।', 'No messages yet. Write the first one.')));

  const paint = cid => {   /* put fresh messages in place without rebuilding the page (so a half-typed message is not lost) */
    const box = document.querySelector('[data-rmlist="' + cid + '"]'), x = room(cid);
    if (box && x.d) { box.innerHTML = listHtml(cid, x.d.messages || []); box.scrollTop = box.scrollHeight; } else if (PX.refresh) PX.refresh();
  };
  const load = async (cid, quiet) => {
    const x = room(cid); if (x.l) return; x.l = true; if (!quiet) x.e = '';
    const r = await call({ act: 'list', cid }); x.l = false;
    if (ok(r)) { x.d = { role: r.j.role, files: r.j.files || [], messages: r.j.messages || [] }; x.e = ''; }
    else if (!quiet) x.e = r.status === 401 ? 'login' : r.status === 403 ? 'forbidden' : r.status === 402 ? 'subdue' : 'load';
    if (quiet) { if (ok(r)) paint(cid); } else if (PX.refresh) PX.refresh();
  };
  const loadCounts = async () => { if (C.l) return; C.l = true; C.e = ''; const r = await call({ act: 'counts', seen: seen() }); C.l = false; if (ok(r)) C.d = r.j.counts || {}; else C.e = r.status === 401 ? 'login' : 'load'; if (PX.refresh && !document.querySelector('.pt-body input:focus, .pt-body select:focus, .pt-body textarea:focus')) PX.refresh(); };
  /* messages nobody has read yet, across all my courses: the red number in the side menu. 0 until the counts have loaded. */
  const unread = () => { if (!A.user || !['t', 's'].includes(letter()) || !calls[letter()]) return 0; if (!C.d && !C.e && !C.l) setTimeout(loadCounts, 0); return C.d ? Object.keys(C.d).reduce((a, k) => a + (Number(C.d[k] && C.d[k].fresh) || 0), 0) : 0; };
  const wait = (title, cid) => {
    const x = room(cid); if (!x.d && !x.e && !x.l) setTimeout(() => load(cid), 0);
    if (x.e === 'subdue') return UI.card(title, `<div class="alert bad"><div><p><b>🔒 ${T('কিস্তি বাকি — ফাইল ও মেসেজ বন্ধ আছে', 'Instalment due — files and messages are closed')}</b></p><p><b>${T('চালিয়ে যেতে অনুগ্রহ করে পেমেন্ট সম্পূর্ণ করুন।', 'Please complete the payment to continue.')}</b></p><p>${T('এই কোর্সের কিস্তি পরিশোধ না হওয়া পর্যন্ত ফাইল, মেসেজ ও ক্লাস লিংক পাবেন না। কিস্তি দিলেই সাথে সাথে সব খুলে যাবে।', 'Files, messages and class links stay closed until this course’s instalment is paid. They open again the moment you pay.')}</p><a class="btn btn-p btn-sm" href="#s-paysub-${esc(cid)}">${T('কিস্তি পরিশোধ করুন', 'Pay instalment')}</a></div></div>`);
    if (x.e) return UI.card(title, `<div class="alert bad"><div><p>${x.e === 'login' ? T('সেশন শেষ। আবার লগইন করুন।', 'Session expired. Please log in again.') : x.e === 'forbidden' ? T('এই কোর্সে আপনার প্রবেশাধিকার নেই।', 'You do not have access to this course.') : T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-rm="retry" data-cid="${esc(cid)}">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    if (!x.d) return UI.card(title, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    return null;
  };

  /* the files of one course. manage = the teacher who owns it (may upload and delete) */
  const filesCard = (cid, manage) => {
    const title = T('কোর্সের ফাইল', 'Course files'), w = wait(title, cid); if (w) return w;
    const fs = room(cid).d.files, sibs = manage && PX.room && PX.room.sibs ? (PX.room.sibs(cid) || 0) : 0;   /* how many other sections this course has (teacher only) */
    const list = fs.length ? fs.map(f => `<div class="srow"><div class="srow-m"><b>${esc(f.name)}</b><small>${[kindOf(f.path), size(f.size), fd(String(f.created_at || '').slice(0, 10))].filter(Boolean).join(' · ')}</small></div><div class="srow-a"><button class="btn btn-p btn-sm" type="button" data-rm="dl" data-cid="${esc(cid)}" data-path="${esc(f.path)}">${T('ডাউনলোড', 'Download')}</button>${manage ? `<button class="btn btn-o btn-sm danger" type="button" data-rm="fdel" data-cid="${esc(cid)}" data-id="${esc(f.id)}">${T('মুছুন', 'Delete')}</button>` : ''}</div></div>`).join('')
      : UI.empty(manage ? T('এখনো কোনো ফাইল দেননি।', 'You have not shared any file yet.') : T('মেন্টর এখনো কোনো ফাইল দেননি।', 'The mentor has not shared any file yet.'));
    const form = manage ? `<form data-rmf="${esc(cid)}" class="rm-up">
      <input type="text" name="title" maxlength="120" autocomplete="off" placeholder="${T('ফাইলের নাম / হেডার — যেমন: অধ্যায় ৩ ওয়ার্কশিট', 'File heading — e.g. Chapter 3 worksheet')}" aria-label="${T('ফাইলের নাম', 'File heading')}">
      <input type="file" name="file" accept="${ACCEPT}" required aria-label="${T('ফাইল', 'File')}">
      ${sibs ? `<label class="ck"><input type="checkbox" name="all" value="1" checked><span>${T('এই কোর্সের অন্য ' + n(sibs) + 'টি সেকশনেও দিন', 'Also give it to the other ' + sibs + (sibs === 1 ? ' section' : ' sections') + ' of this course')}</span></label>` : ''}
      <button class="btn btn-p btn-sm" type="submit">${T('ফাইল যোগ করুন', 'Add file')}</button>
      <small class="soft">${T('নাম না দিলে ফাইলের নিজের নামই দেখানো হবে। সর্বোচ্চ ৫ MB · PDF, Word, PowerPoint, Excel, ছবি, ZIP', 'Without a heading the file\'s own name is shown. Up to 5 MB · PDF, Word, PowerPoint, Excel, image, ZIP')}</small>
      <small class="err" data-rme role="alert"></small></form>` : '';
    return UI.card(title, form + list);
  };
  /* the group messages of one course */
  /* `courses` here is [{ cid, title }] with PLAIN titles: this file escapes them when it draws them, so a caller
     must NOT pre-escape (that would show &amp;lt; on the page). */
  const chatCard = cid => {
    const title = T('কোর্সের মেসেজ (গ্রুপ)', 'Course messages (group)'), w = wait(title, cid); if (w) return w;
    markSeen(cid);
    setTimeout(() => { const b = document.querySelector('[data-rmlist="' + cid + '"]'); if (b) b.scrollTop = b.scrollHeight; }, 0);
    return UI.card(title, `<p class="soft">${T('এই কোর্সের মেন্টর ও সব এনরোল করা স্টুডেন্ট এখানকার মেসেজ দেখতে পান।', 'The mentor and every enrolled student of this course can see these messages.')}</p>
      <div class="rm-list" data-rmlist="${esc(cid)}">${listHtml(cid, room(cid).d.messages)}</div>
      <form data-rmc="${esc(cid)}" class="rm-send"><input name="text" maxlength="2000" autocomplete="off" placeholder="${T('মেসেজ লিখুন…', 'Type a message…')}" aria-label="${T('মেসেজ', 'Message')}">
        <label class="btn btn-o btn-sm rm-att">📎 <span data-rmfn>${T('ফাইল', 'File')}</span><input type="file" name="file" accept="${ACCEPT}" hidden></label>
        <button class="btn btn-p btn-sm" type="submit">${T('পাঠান', 'Send')}</button><small class="soft">${T('ফাইল সর্বোচ্চ ৫ MB', 'File up to 5 MB')}</small><small class="err" data-rme role="alert"></small></form>`);
  };
  /* the Messages page: every course with how many messages it has; click one to open its conversation.
     courses: [{ cid, title }] (titles already safe to show) */
  const inbox = courses => {
    const title = T('মেসেজ', 'Messages'), cur = PX.S.tab && PX.S.tab.rmopen;
    if (!courses.length) return UI.card(title, UI.empty(letter() === 't' ? T('আপনার কোনো লাইভ কোর্স নেই।', 'You have no live course yet.') : T('আপনি এখনো কোনো কোর্সে এনরোল করেননি।', 'You have not enrolled in any course yet.')));
    if (cur && courses.some(c => c.cid === cur)) { const c = courses.find(x => x.cid === cur); return `<button type="button" class="lnk back" data-rm="back">${T('← সব কোর্স', '← All courses')}</button><h3 class="rm-h">${esc(c.title)}</h3><p class="rm-more"><a class="lnk" href="#${letter()}-course-${esc(cur)}" data-rm-room>${T('এই কোর্সের ফাইল, নোটিশ ও ক্লাস দেখুন →', 'Files, notices and classes of this course →')}</a></p>` + chatCard(cur); }
    if (!C.d && !C.e && !C.l) setTimeout(loadCounts, 0);
    if (C.e) return UI.card(title, `<div class="alert bad"><div><p>${T('লোড করা যায়নি।', 'Could not load.')} <button class="btn btn-o btn-sm" type="button" data-rm="cretry">${T('আবার চেষ্টা', 'Retry')}</button></p></div></div>`);
    if (!C.d) return UI.card(title, `<p class="soft">${T('লোড হচ্ছে…', 'Loading…')}</p>`);
    return UI.card(title, `<p class="soft">${T('প্রতিটি কোর্সের আলাদা মেসেজ গ্রুপ আছে। কোর্সে ক্লিক করে মেসেজ দেখুন ও লিখুন।', 'Each course has its own message group. Click a course to read and write.')}</p>`
      + courses.map(c => { const k = C.d[c.cid] || { total: 0, fresh: 0, last: '' }; return `<button type="button" class="srow rm-row" data-rm="open" data-cid="${esc(c.cid)}"><span class="srow-m"><b>${esc(c.title)}</b><small>${k.total ? n(k.total) + ' ' + T('টি মেসেজ', k.total === 1 ? 'message' : 'messages') + (k.last ? ' · ' + T('সর্বশেষ ', 'last ') + when(k.last) : '') : T('এখনো কোনো মেসেজ নেই', 'No messages yet')}</small></span><span class="srow-a">${k.fresh ? UI.chip(n(k.fresh) + ' ' + T('নতুন', 'new'), 'warn') : ''}${UI.chip(n(k.total), 'info')}</span></button>`; }).join(''));
  };

  /* upload one file for a course: ask the server for a one-time link, then send the file straight to storage */
  const upload = async (cid, file, kind) => {
    if (!file) return { ok: false, msg: T('একটি ফাইল বেছে নিন।', 'Choose a file.') };
    if (!EXT.test(file.name)) return { ok: false, msg: T('এই ধরনের ফাইল দেওয়া যায় না। PDF, Word, PowerPoint, Excel, ছবি বা ZIP দিন।', 'This file type is not allowed. Use PDF, Word, PowerPoint, Excel, an image or ZIP.') };
    if (file.size > MAX) return { ok: false, msg: T('ফাইলটি ৫ MB-এর বেশি। ছোট ফাইল দিন।', 'The file is larger than 5 MB. Please use a smaller one.') };
    const r = await call({ act: 'upload', cid, kind, file: { name: file.name, size: file.size } });
    if (!ok(r) || !r.j.url) return { ok: false, msg: r.status === 402 ? T('কিস্তি বাকি — আগে কিস্তি পরিশোধ করুন।', 'Instalment due — please pay it first.') : r.status === 403 ? T('এটি করার অনুমতি নেই।', 'You are not allowed to do this.') : T('আপলোড শুরু করা যায়নি। আবার চেষ্টা করুন।', 'Could not start the upload. Please try again.') };
    try { const f = new FormData(); f.append('cacheControl', '3600'); f.append('', file); const p = await fetch(r.j.url, { method: 'PUT', body: f }); if (!p.ok) return { ok: false, msg: T('ফাইল আপলোড হয়নি। আবার চেষ্টা করুন।', 'The file did not upload. Please try again.') }; }
    catch (e) { return { ok: false, msg: T('ফাইল আপলোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'The file did not upload. Check your connection and try again.') }; }
    return { ok: true, file: r.j.file };
  };
  const busy = (f, on) => { const b = f.querySelector('button[type=submit]'); if (b) { b.disabled = on; if (on) { b.dataset.t = b.textContent; b.textContent = T('অপেক্ষা করুন…', 'Please wait…'); } else if (b.dataset.t) b.textContent = b.dataset.t; } };

  document.addEventListener('change', e => {
    const i = e.target; if (!i || i.type !== 'file' || !i.closest || !i.closest('form[data-rmc]')) return;
    const s = i.closest('form').querySelector('[data-rmfn]'); if (s) s.textContent = i.files && i.files[0] ? i.files[0].name.slice(0, 24) : T('ফাইল', 'File');
  });
  document.addEventListener('submit', async e => {
    const fc = e.target.closest && e.target.closest('form[data-rmc]'), ff = e.target.closest && e.target.closest('form[data-rmf]');
    if (!fc && !ff) return; e.preventDefault();
    const f = fc || ff, cid = fc ? fc.dataset.rmc : ff.dataset.rmf, er = f.querySelector('[data-rme]'); if (er) er.textContent = '';
    const file = f.elements.file && f.elements.file.files && f.elements.file.files[0];
    if (ff) {   /* a course file (teacher) */
      busy(f, true); const u = await upload(cid, file, 'file');
      if (!u.ok) { busy(f, false); if (er) er.textContent = u.msg; return; }
      const all = !!(f.elements.all && f.elements.all.checked);
      const r = await call({ act: 'addfile', cid, file: u.file, title: (f.elements.title && f.elements.title.value || '').trim(), all }); busy(f, false);
      if (ok(r)) { Object.keys(R).forEach(k => { if (R[k]) R[k].d = null; }); f.reset(); if (window.CHOK) CHOK(all && r.j && r.j.shared ? T('ফাইলটি এই সেকশনে এবং আরও ' + n(r.j.shared) + 'টি সেকশনে যোগ হয়েছে।', 'The file has been added to this section and ' + r.j.shared + ' more.') : T('ফাইলটি যোগ হয়েছে। এই কোর্সের স্টুডেন্টরা এখন এটি দেখতে পাবে।', 'The file has been added. Students of this course can see it now.'), { title: T('ফাইল যোগ হয়েছে', 'File added') }); if (PX.refresh) PX.refresh(); }
      else if (er) er.textContent = T('ফাইলটি সেভ করা যায়নি। আবার চেষ্টা করুন।', 'The file could not be saved. Please try again.');
      return;
    }
    const text = (f.elements.text && f.elements.text.value || '').trim();
    if (!text && !file) { if (er) er.textContent = T('মেসেজ লিখুন বা ফাইল দিন।', 'Write a message or attach a file.'); return; }
    busy(f, true); let att = null;
    if (file) { const u = await upload(cid, file, 'chat'); if (!u.ok) { busy(f, false); if (er) er.textContent = u.msg; return; } att = u.file; }
    const r = await call({ act: 'send', cid, body: text, file: att }); busy(f, false);
    if (ok(r)) { f.reset(); const s = f.querySelector('[data-rmfn]'); if (s) s.textContent = T('ফাইল', 'File'); C.d = null; markSeen(cid); await load(cid, true); }
    else if (er) er.textContent = r.status === 402 ? T('কিস্তি বাকি — আগে কিস্তি পরিশোধ করুন।', 'Instalment due — please pay it first.') : r.status === 403 ? T('এই কোর্সে মেসেজ পাঠানোর অনুমতি নেই।', 'You are not allowed to message in this course.') : T('মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।', 'The message could not be sent. Please try again.');
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-rm]'); if (!b) return;
    const a = b.dataset.rm, cid = b.dataset.cid;
    if (a === 'open') { PX.S.tab.rmopen = cid; if (PX.refresh) PX.refresh(); return; }
    if (a === 'back') { PX.S.tab.rmopen = ''; C.d = null; if (PX.refresh) PX.refresh(); return; }
    if (a === 'retry') { room(cid).e = ''; load(cid); return; }
    if (a === 'cretry') { C.e = ''; loadCounts(); return; }
    if (a === 'dl') {   /* open the tab first (inside the click) so the browser does not block it, then send it to the file */
      let w = null; try { w = window.open('', '_blank'); } catch (x) { w = null; }
      const r = await call({ act: 'download', cid, path: b.dataset.path });
      if (ok(r) && r.j.url) { if (w) w.location = r.j.url; else location.href = r.j.url; }
      else { if (w) try { w.close(); } catch (x) {} if (PX.toast) PX.toast(T('ফাইলটি খোলা যায়নি। আবার চেষ্টা করুন।', 'The file could not be opened. Please try again.')); }
      return;
    }
    if (a === 'fdel') {
      b.disabled = true; const r = await call({ act: 'delfile', cid, id: b.dataset.id }); b.disabled = false;
      if (ok(r)) { room(cid).d = null; if (PX.toast) PX.toast(T('ফাইল মুছে ফেলা হয়েছে।', 'File deleted.')); if (PX.refresh) PX.refresh(); }
      else if (PX.toast) PX.toast(T('মুছে ফেলা যায়নি।', 'Could not delete.'));
    }
  });
  /* while a conversation is open, look for new messages every 20 seconds */
  setInterval(() => { if (document.hidden) return; const box = document.querySelector('[data-rmlist]'); if (!box || !A.user) return; const cid = box.dataset.rmlist; if (room(cid).d && !room(cid).l) load(cid, true); }, 20000);

  PX.room = { unread, fresh: () => { unread(); const o = {}; if (C.d) Object.keys(C.d).forEach(k => { const f = Number(C.d[k] && C.d[k].fresh) || 0; if (f) o[k] = f; }); return o; }, ready: () => !!C.d, use: (l, fn) => { calls[l] = fn; }, filesCard, chatCard, inbox, upload, fileLink, call, reset: () => { Object.keys(R).forEach(k => delete R[k]); C.d = null; } };
})();
