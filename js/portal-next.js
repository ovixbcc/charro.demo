/* The "next class" card at the top of the mentor and the student dashboard: which class comes next, when, how long until it
   starts, and ONE big button (Start class / Join class) that works from 15 minutes before the class.
   PX.nextClass.card(o) only draws; each portal hands it its own class row and what the button may do:
     o = { who:'t'|'s', title, date, time 'HH:MM', mins, makeup, href (the class link, '' when there is none yet), open (may go in now),
           opensAt 'HH:MM', attrs (extra attributes for the button), block (html shown INSTEAD of the button: a fee or a review that is due),
           noLink (html shown when no link exists yet) }
   The countdown text is refreshed every half minute without redrawing the page. */
(function () {
  'use strict';
  if (!window.PX) return;
  const PX = window.PX;
  const T = (b, e) => (window.CH && CH.lang() === 'bn' ? b : e);
  const n = x => (window.CH ? CH.num(x) : String(x));
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BD = 6 * 3600000;
  const today = () => new Date(Date.now() + BD).toISOString().slice(0, 10);
  const startMs = (date, time) => Date.parse(date + 'T' + (/^\d{1,2}:\d{2}$/.test(time || '') ? String(time).padStart(5, '0') : '00:00') + ':00+06:00');
  /* "in 2 h 15 min", "in 12 min", "started 5 min ago", "tomorrow", "in 3 days" */
  const until = (date, time, mins) => {
    if (!/^\d{1,2}:\d{2}$/.test(time || '')) return date === today() ? T('আজ', 'Today') : '';
    const d = Math.round((startMs(date, time) - Date.now()) / 60000);
    if (d <= 0) return -d < (mins || 60) ? T('ক্লাস চলছে · ' + n(-d) + ' মিনিট আগে শুরু হয়েছে', 'Class is on · started ' + n(-d) + ' min ago') : T('ক্লাসের সময় শেষ', 'Class time is over');
    if (d < 60) return T(n(d) + ' মিনিট পর শুরু', 'Starts in ' + n(d) + ' min');
    if (d < 24 * 60) return T(n(Math.floor(d / 60)) + ' ঘণ্টা ' + n(d % 60) + ' মিনিট পর শুরু', 'Starts in ' + n(Math.floor(d / 60)) + ' h ' + n(d % 60) + ' min');
    const days = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(today() + 'T00:00:00Z')) / 86400000);
    return days === 1 ? T('আগামীকাল', 'Tomorrow') : T(n(days) + ' দিন পর', 'In ' + n(days) + ' days');
  };
  /* may the button be pressed now? the same hours the server uses: 15 minutes before the start until 30 minutes after the end */
  const openNow = (date, time, mins) => {
    if (date !== today()) return false;
    if (!/^\d{1,2}:\d{2}$/.test(time || '')) return true;
    const now = Date.now(), st = startMs(date, time);
    return now >= st - 15 * 60000 && now <= st + ((mins || 60) + 30) * 60000;
  };
  /* when the button opens: 15 minutes before the start, as 'HH:MM' ('' when the class has no time) */
  const opensAt = time => { const m = /^(\d{1,2}):(\d{2})$/.exec(time || ''); if (!m) return ''; const v = Math.max(0, +m[1] * 60 + +m[2] - 15); return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0'); };
  const fd = d => (PX.fd ? PX.fd(d) : d);
  const card = o => {
    const mentor = o.who === 't', label = mentor ? T('ক্লাস শুরু করুন', 'Start class') : T('ক্লাসে যোগ দিন', 'Join class');
    const when = fd(o.date) + (o.time ? ' · ' + (PX.t24to12(o.time) || o.time) : '') + (o.mins ? ' · ' + n(o.mins) + ' ' + T('মিনিট', 'min') : '');
    let act;
    if (o.block) act = o.block;
    else if (!o.href) act = o.noLink || `<small class="soft">${T('ক্লাস লিংক এখনো দেওয়া হয়নি', 'The class link has not been added yet')}</small>`;
    else if (o.open) act = `<a class="btn btn-p btn-lg nx-go" href="${esc(o.href)}" target="_blank" rel="noopener" data-nx-go ${o.attrs || ''}>${label}</a><small class="soft">${T('নতুন ট্যাবে খুলবে', 'Opens in a new tab')}</small>`;
    else act = `<button class="btn btn-p btn-lg nx-go" type="button" disabled data-nx-wait>${label}</button><small class="soft">${o.opensAt ? T('বাটনটি খুলবে ', 'The button opens at ') + (PX.t24to12(o.opensAt) || o.opensAt) + T(' (ক্লাসের ১৫ মিনিট আগে)', ' (15 minutes before class)') : T('ক্লাস শুরুর ১৫ মিনিট আগে বাটনটি খুলবে', 'The button opens 15 minutes before the class')}</small>`;
    return `<section class="card nx${o.open && o.href && !o.block ? ' nx-on' : ''}" data-nx aria-label="${T('পরের ক্লাস', 'Next class')}">
      <div class="nx-m"><small class="nx-k">${T('পরের ক্লাস', 'Next class')}${o.makeup ? ' · ' + T('মেকআপ', 'Make-up') : ''}</small><h3>${o.title}</h3><p class="nx-w">${esc(when)}</p>
        <p class="nx-in" data-nx-count data-d="${esc(o.date)}" data-t="${esc(o.time || '')}" data-m="${esc(o.mins || 60)}">${esc(until(o.date, o.time, o.mins))}</p></div>
      <div class="nx-a">${act}</div></section>`;
  };
  const none = (who, more) => `<section class="card nx nx-none" data-nx><div class="nx-m"><small class="nx-k">${T('পরের ক্লাস', 'Next class')}</small><h3>${T('সামনে কোনো ক্লাস নেই', 'No class coming up')}</h3><p class="nx-w">${more || ''}</p></div></section>`;
  /* the first class that is not over yet: rows = [{ date, start_time, duration_min, status }] */
  const pick = rows => {
    const td = today(), now = Date.now();
    return (rows || []).filter(s => s && s.status === 'scheduled' && s.date >= td && !(s.date === td && /^\d{1,2}:\d{2}$/.test(s.start_time || '') && now > startMs(s.date, s.start_time) + ((s.duration_min || 60) + 30) * 60000))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.start_time || '').localeCompare(String(b.start_time || '')))[0] || null;
  };
  /* keep the countdown true; when a waiting button's time has come, redraw the page once so it turns into the real button */
  setInterval(() => {
    if (document.hidden) return;
    const el = document.querySelector('[data-nx-count]'); if (!el) return;
    const d = el.getAttribute('data-d'), t = el.getAttribute('data-t'), m = +el.getAttribute('data-m') || 60;
    el.textContent = until(d, t, m);
    if (document.querySelector('[data-nx-wait]') && openNow(d, t, m) && PX.refresh && !document.querySelector('.pt-body input:focus, .pt-body select:focus, .pt-body textarea:focus')) PX.refresh();
  }, 30000);
  /* ---------- the dashboard home of a mentor and of a student, below the next-class card ----------
     Three blocks, drawn the same way for both: my courses as picture cards, unread messages, latest notices.
     Each portal hands in its own data; nothing here asks the server anything. */
  const ic = k => (PX.ic ? PX.ic(k) : '');
  const yt = u => (window.CH && CH.ytId ? CH.ytId(u) : '');
  const picOf = c => c.thumb || (yt(c.video) ? 'https://img.youtube.com/vi/' + yt(c.video) + '/hqdefault.jpg' : '');
  const head = (icon, title, more) => `<header class="dh-h"><span class="dh-i">${ic(icon)}</span><h3>${title}</h3>${more || ''}</header>`;
  /* hello(name, line): the greeting strip */
  const hello = (name, line) => { const h = new Date(Date.now() + BD).getUTCHours(), g = h < 12 ? T('শুভ সকাল', 'Good morning') : h < 17 ? T('শুভ দুপুর', 'Good afternoon') : T('শুভ সন্ধ্যা', 'Good evening');
    return `<section class="dh-hello" data-dh-hello><div><h2>${g}${name ? ', ' + esc(name) : ''} 👋</h2>${line ? `<p>${line}</p>` : ''}</div></section>`; };
  /* courses: [{ id, title (safe html), thumb, video, chips (safe html), sub (safe html), href, unread }] */
  const courses = (list, o) => {
    o = o || {};
    const cards = (list || []).map(c => { const pic = picOf(c);
      return `<a class="dh-c" href="${esc(c.href)}" data-dh-course="${esc(c.id)}"><span class="dh-pic${pic ? '' : ' dh-nopic'}">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy" onerror="this.parentNode.classList.add('dh-nopic');this.remove()">` : ''}<i aria-hidden="true">${ic('book')}</i>${yt(c.video) ? `<b class="dh-play" aria-hidden="true">${ic('play')}</b>` : ''}${c.unread ? `<em title="${T('না-পড়া মেসেজ', 'Unread messages')}">${n(c.unread)}</em>` : ''}</span>
        <span class="dh-cb"><b class="dh-ct">${c.title}</b>${c.chips ? `<span class="dh-chips">${c.chips}</span>` : ''}${c.sub ? `<small>${c.sub}</small>` : ''}<span class="dh-go">${o.go || T('কোর্স রুম খুলুন', 'Open course room')} →</span></span></a>`; }).join('');
    return `<section class="dh" data-dh="courses">${head('book', (o.title || T('আমার কোর্স', 'My courses')) + (list && list.length ? ' <span class="dh-n">' + n(list.length) + '</span>' : ''), o.more || '')}${cards ? `<div class="dh-cs">${cards}</div>` : `<p class="dh-empty">${o.empty || T('এখনো কোনো কোর্স নেই।', 'No course yet.')}</p>`}</section>`;
  };
  /* unread: [{ title (safe html), n, href }] ; loaded = the counts have arrived */
  const unreadBox = (list, loaded, allHref) => {
    const rows = (list || []).filter(x => x.n > 0);
    const body = !loaded ? `<p class="dh-empty">${T('লোড হচ্ছে…', 'Loading…')}</p>` : rows.length
      ? `<ul class="dh-list">${rows.map(x => `<li><a href="${esc(x.href)}"><span class="dh-dot"></span><b>${x.title}</b><em>${n(x.n)} ${T('টি নতুন', 'new')}</em></a></li>`).join('')}</ul>`
      : `<p class="dh-empty dh-ok">✓ ${T('সব মেসেজ পড়া হয়েছে।', 'You have read every message.')}</p>`;
    return `<section class="dh" data-dh="unread">${head('chat', T('না-পড়া মেসেজ', 'Unread messages') + (rows.length ? ' <span class="dh-n dh-red">' + n(rows.reduce((a, x) => a + x.n, 0)) + '</span>' : ''), allHref ? `<a class="dh-more" href="${esc(allHref)}">${T('সব মেসেজ', 'All messages')}</a>` : '')}${body}</section>`;
  };
  /* notices: [{ title, course (safe html), date (text), body }] newest first; at most three are shown */
  const noticesBox = (list, loaded, allHref, emptyText) => {
    const rows = (list || []).slice(0, 3);
    const body = !loaded ? `<p class="dh-empty">${T('লোড হচ্ছে…', 'Loading…')}</p>` : rows.length
      ? `<ul class="dh-list dh-nt">${rows.map(x => `<li><a href="${esc(allHref || '#')}"><span class="dh-date">${esc(x.date || '')}</span><span><b>${esc(x.title || '')}</b><small>${x.course || ''}${x.body ? ' · ' + esc(String(x.body).replace(/\s+/g, ' ').slice(0, 90)) : ''}</small></span></a></li>`).join('')}</ul>`
      : `<p class="dh-empty">${emptyText || T('এখনো কোনো নোটিশ নেই।', 'No notices yet.')}</p>`;
    return `<section class="dh" data-dh="notices">${head('file', T('নোটিশ', 'Notices'), allHref ? `<a class="dh-more" href="${esc(allHref)}">${T('সব নোটিশ', 'All notices')}</a>` : '')}${body}</section>`;
  };
  /* every class the mentor can start, of every kind, soonest first.
     items: [{ kind (text), tone ('', 'mk', 'in', 'wb'), title (safe html), sub (safe html), date, time, mins, href, open, attrs, act (html used instead of a link) }] */
  const classesBox = (items, loaded, moreHref) => {
    const rows = (items || []).slice().sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time || '').localeCompare(String(b.time || '')));
    const btn = x => x.act ? x.act
      : !x.href ? `<a class="btn btn-o btn-sm" href="#t-classlink">${T('লিংক দিন', 'Add the link')}</a>`
      : x.open ? `<a class="btn btn-p btn-sm" href="${esc(x.href)}" target="_blank" rel="noopener" data-cls-go ${x.attrs || ''}>${T('শুরু করুন', 'Start')}</a>`
      : `<button class="btn btn-p btn-sm" type="button" disabled data-cls-wait title="${T('ক্লাসের ১৫ মিনিট আগে খুলবে', 'Opens 15 minutes before the class')}">${T('শুরু করুন', 'Start')}</button>`;
    const body = !loaded && !rows.length ? `<p class="dh-empty">${T('লোড হচ্ছে…', 'Loading…')}</p>` : rows.length
      ? `<ul class="dh-cls">${rows.map(x => `<li data-cls="${esc(x.tone || 'cl')}"><span class="dh-kind dh-k-${esc(x.tone || 'cl')}">${esc(x.kind)}</span><span class="dh-cm"><b>${x.title}</b><small>${esc(fd(x.date))}${x.time ? ' · ' + esc(PX.t24to12(x.time) || x.time) : ''}${x.mins ? ' · ' + n(x.mins) + ' ' + T('মিনিট', 'min') : ''}${x.sub ? ' · ' + x.sub : ''}</small><small class="dh-in">${esc(until(x.date, x.time, x.mins))}</small></span><span class="dh-ca">${btn(x)}</span></li>`).join('')}</ul>`
      : `<p class="dh-empty">${T('আগামী ৭ দিনে কোনো ক্লাস নেই।', 'No class in the next 7 days.')}</p>`;
    return `<section class="dh" data-dh="classes">${head('calendar', T('আপনার সব ক্লাস (আগামী ৭ দিন)', 'All your classes (next 7 days)') + (rows.length ? ' <span class="dh-n">' + n(rows.length) + '</span>' : ''), moreHref ? `<a class="dh-more" href="${esc(moreHref)}">${T('পুরো শিডিউল', 'Full schedule')}</a>` : '')}${body}</section>`;
  };
  /* any ready-made body under the same kind of heading */
  const wrap = (key, icon, title, more, body) => `<section class="dh" data-dh="${key}">${head(icon, title, more || '')}${body}</section>`;
  PX.home = { hello, courses, classes: classesBox, wrap, unread: unreadBox, notices: noticesBox, two: (a, b) => `<div class="dh-two">${a}${b}</div>` };
  PX.nextClass = { card, none, pick, openNow, opensAt, until, today };
})();
