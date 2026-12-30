/* The on-site classroom page: /classroom?c=<course id>  (or ?c=test, the practice room on staging), /classroom?w=<webinar id> or /classroom?d=<intro class booking>.
   Asks the server for a room and a pass (server/classroom.js decides who may enter and when), then shows the class inside this page.
   Daily's own script is only fetched when the person is really let in. */
(function () {
  'use strict';
  var A = window.CHAUTH, main = document.getElementById('cr-main'), ttl = document.getElementById('cr-title'), tag = document.getElementById('cr-tag');
  var bn = false; try { bn = localStorage.getItem('chaatro-lang') === 'bn'; } catch (e) { /* English */ }
  document.documentElement.lang = bn ? 'bn' : 'en';
  var T = function (b, e) { return bn ? b : e; };
  var QS = new URLSearchParams(location.search), gk = QS.get('k') || '', cid = QS.get('c') || '', wid = QS.get('w') || '', did = QS.get('d') || '', call = null, busy = false;   /* ?c= a course's class, ?w= a webinar, ?d= a free intro class */

  if (/\.vercel\.app$/.test(location.hostname) || /^staging\./.test(location.hostname)) { tag.textContent = 'STAGING'; tag.hidden = false; }

  /* a message in the middle of the page; every text goes in as text, never as HTML */
  var show = function (head, text, btns) {
    var d = document.createElement('div'); d.className = 'cr-box'; d.setAttribute('role', 'status');
    if (head) { var h = document.createElement('h1'); h.textContent = head; d.appendChild(h); }
    if (text) { var p = document.createElement('p'); p.textContent = text; d.appendChild(p); }
    if (btns && btns.length) {
      var w = document.createElement('div'); w.className = 'cr-btns';
      btns.forEach(function (b, i) { var x = document.createElement(b.href ? 'a' : 'button'); x.className = 'cr-btn' + (i ? '' : ' p'); x.textContent = b.t; if (b.href) x.href = b.href; else { x.type = 'button'; x.onclick = b.go; } w.appendChild(x); });
      d.appendChild(w);
    }
    main.replaceChildren(d);
  };
  var dash = function () { if (wid && gk) return { t: T('ওয়েবিনার পেজে যান', 'Go to webinars'), href: '/webinars' }; return { t: T('ড্যাশবোর্ডে যান', 'Go to dashboard'), href: '/' + (A && A.user && A.roleLoaded ? A.home() : '#s-home') }; };
  var retry = { t: T('আবার চেষ্টা করুন', 'Try again'), go: function () { enter(); } };
  var t12 = function (s) { var m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); if (!m) return ''; var h = +m[1]; return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' AM' : ' PM'); };

  var MSG = {
    NOT_SET_UP: ['ক্লাসরুম এখনো চালু হয়নি', 'The classroom is not set up yet', 'Daily.co-র key এখনো Vercel-এ বসানো হয়নি, অথবা বসানোর পর সাইট নতুন করে deploy হয়নি।', 'The Daily.co key is not in Vercel yet, or the site has not been redeployed since it was added.'],
    KEY_REFUSED: ['Daily.co key গ্রহণ করেনি', 'Daily.co refused the key', 'Vercel-এ DAILY_API_KEY ঠিকভাবে কপি হয়েছে কি না দেখুন।', 'Check that DAILY_API_KEY was copied correctly into Vercel.'],
    ZOOM_KEY_REFUSED: ['Zoom key গ্রহণ করেনি', 'Zoom refused the key', 'অ্যাডমিনকে জানান: Vercel-এর Zoom key-গুলো ঠিক আছে কি না দেখতে হবে।', 'Tell the admin: the Zoom keys in Vercel need to be checked.'],
    ROOM_FAILED: ['ক্লাসরুম খোলা যায়নি', 'Could not open the classroom', 'একটু পরে আবার চেষ্টা করুন।', 'Please try again in a moment.'],
    NOT_OPEN: ['ক্লাস এখনো খোলেনি', 'The class is not open yet', 'ক্লাস শুরুর ১৫ মিনিট আগে ক্লাসরুম খোলে।', 'The classroom opens 15 minutes before the class.'],
    CLASS_OVER: ['আজকের ক্লাস শেষ', 'Today\'s class is over', 'পরের ক্লাসের সময় ড্যাশবোর্ডে দেখুন।', 'See your dashboard for the next class.'],
    NO_CLASS_TODAY: ['আজ এই কোর্সের কোনো ক্লাস নেই', 'This course has no class today', 'পরের ক্লাসের সময় ড্যাশবোর্ডে দেখুন।', 'See your dashboard for the next class.'],
    NOT_REGISTERED: ['আগে রেজিস্ট্রেশন করুন', 'Register first', 'এই ওয়েবিনারে ঢুকতে আগে ফ্রি রেজিস্ট্রেশন করতে হবে।', 'You need to register (free) before you can join this webinar.'],
    FORBIDDEN: ['এই ক্লাসে আপনার প্রবেশাধিকার নেই', 'You do not have access to this class', 'যে অ্যাকাউন্ট দিয়ে কোর্সটি কিনেছেন, সেটি দিয়ে লগইন করুন।', 'Log in with the account that bought the course.'],
    SUB_DUE: ['কিস্তি বাকি আছে', 'An instalment is due', 'কিস্তি পরিশোধ করলে ক্লাসরুম খুলে যাবে।', 'The classroom opens again once the instalment is paid.'],
    REVIEW_DUE: ['আগের ক্লাসের রিভিউ বাকি', 'A class review is waiting', 'ড্যাশবোর্ডে আগের ক্লাসের রিভিউ দিলে এই ক্লাস খুলে যাবে।', 'Review the earlier class on your dashboard to open this one.'],
    VIEW_ONLY: ['“View as” থেকে ক্লাসে ঢোকা যায় না', 'You cannot enter a class while viewing as someone', 'আগে “View as” থেকে বের হয়ে আসুন।', 'Exit "View as" first.'],
    BAD_COURSE: ['লিংকটি ঠিক নয়', 'This link is not right', 'ড্যাশবোর্ড থেকে ক্লাসটি আবার খুলুন।', 'Open the class again from your dashboard.'],
    NOT_FOUND: ['পেজটি পাওয়া যায়নি', 'Page not found', 'ড্যাশবোর্ড থেকে ক্লাসটি আবার খুলুন।', 'Open the class again from your dashboard.']
  };
  var problem = function (code, j) {
    var m = MSG[code]; if (!m) return show(T('ক্লাসরুম খোলা যায়নি', 'Could not open the classroom'), T('ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।', 'Check your connection and try again.'), [retry, dash()]);
    if (code === 'NOT_REGISTERED') return show(T(m[0], m[1]), T(m[2], m[3]), [{ t: T('ওয়েবিনারের পেজে যান', 'Go to the webinar page'), href: j && /^\/webinar\/[a-z0-9-]+$/.test(j.path || '') ? j.path : '/webinars' }]);
    if (code === 'NOT_OPEN' && wid) return show(T('ওয়েবিনার এখনো শুরু হয়নি', 'The webinar has not opened yet'), T('শুরুর ১৫ মিনিট আগে এখানে ঢোকা যাবে।', 'You can come in from 15 minutes before the start.') + (j && j.opensAt ? ' ' + T('আজ খুলবে ' + t12(j.opensAt) + '-এ।', 'Today it opens at ' + t12(j.opensAt) + '.') : ''), [retry, dash()]);
    var text = T(m[2], m[3]); if (code === 'NOT_OPEN' && j && j.opensAt) text += ' ' + T('আজ খুলবে ' + t12(j.opensAt) + '-এ।', 'Today it opens at ' + t12(j.opensAt) + '.');
    show(T(m[0], m[1]), text, /^(NOT_OPEN|ROOM_FAILED|NOT_SET_UP|KEY_REFUSED)$/.test(code) ? [retry, dash()] : [dash()]);
  };
  var login = function () { try { sessionStorage.setItem('chaatro_room', JSON.stringify({ p: location.pathname + location.search, at: Date.now() })); } catch (e) { /* they can come back by the link */ }
    show(T('আগে লগইন করুন', 'Log in first'), T('লগইন করে ড্যাশবোর্ড থেকে ক্লাসটি খুলুন, অথবা এই লিংকে আবার আসুন।', 'Log in, then open the class from your dashboard or come back to this link.'), [{ t: T('লগইন', 'Log in'), href: '/#login' }]); };

  var lib = function () {
    if (window.Daily) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/js/vendor/daily-0.96.0.js'; s.onload = ok; s.onerror = function () { s.remove(); no(new Error('daily script')); }; document.head.appendChild(s); });
  };
  var stop = function () { var c = call; call = null; if (c) return c.destroy().catch(function () { /* already gone */ }); return Promise.resolve(); };

  var start = function (j) {
    var title = j.title ? T(j.title.bn, j.title.en) : ''; ttl.textContent = title; if (title) document.title = title + ' | ছাত্র.com';
    /* a course class: a link to that course's room (files, notices, messages), opened beside the class so the class keeps running */
    var old = document.getElementById('cr-room'); if (old) old.remove();
    var rl = !j.test && !j.webinar && cid && !wid && !did ? (A.role === 'teacher' ? 't' : A.role === 'student' ? 's' : '') : '';
    if (rl) { var a = document.createElement('a'); a.id = 'cr-room'; a.className = 'cr-room'; a.target = '_blank'; a.rel = 'noopener'; a.href = '/#' + rl + '-course-' + encodeURIComponent(cid); a.textContent = T('কোর্স রুম', 'Course room'); a.title = T('ফাইল, নোটিশ ও মেসেজ (নতুন ট্যাবে)', 'Files, notices and messages (new tab)'); tag.parentNode.insertBefore(a, tag); }
    main.replaceChildren();
    call = window.Daily.createFrame(main, {
      showLeaveButton: true, showFullscreenButton: true, lang: 'en',
      iframeStyle: { position: 'absolute', inset: '0', width: '100%', height: '100%', border: '0' },
      theme: { colors: { accent: '#6A33DB', accentText: '#FFFFFF', background: '#FFFFFF', backgroundAccent: '#F8F5FF', baseText: '#0E0B16', border: '#E6DFF4', mainAreaBg: '#F0E8FF', mainAreaBgAccent: '#E6DFF4', mainAreaText: '#0E0B16', supportiveText: '#5F5878' } }
    });
    call.on('left-meeting', function () {
      stop().then(function () { show(T('আপনি ক্লাস থেকে বের হয়েছেন', 'You left the class'), T('ক্লাস চললে আবার ঢুকতে পারবেন।', 'You can come back while the class is running.'), [{ t: T('আবার ঢুকুন', 'Rejoin'), go: function () { enter(); } }, dash()]); });
    });
    call.on('error', function (e) { console.error('classroom', e && e.errorMsg); stop().then(function () { problem('ROOM_FAILED'); }); });
    return call.join({ url: j.url, token: j.token });
  };

  var enter = async function () {
    if (busy) return; busy = true;
    show('', T('ক্লাসরুম খোলা হচ্ছে…', 'Opening the classroom…'));
    try {
      await A.ready;
      /* a personal webinar link (registered without logging in) needs no login: the key in the link is the pass */
      var guest = !!(wid && gk), tk = guest ? '' : await A.token(); if (!guest && !tk) { login(); return; }
      var r = guest ? await fetch('/api/forms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'webjoin', data: { wid: wid, k: gk } }), cache: 'no-store' })
        : await fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify(wid ? { op: 'classroom', wid: wid } : did ? { op: 'classroom', did: did } : { op: 'classroom', cid: cid }), cache: 'no-store' });
      var j = null; try { j = await r.json(); } catch (e) { /* not json */ }
      if (r.status === 401) { login(); return; }
      if (!r.ok || !j || !j.ok) { problem(j && j.code, j); return; }
      /* a class held on the mentor's own Meet / Zoom link: count a student as present, then go to that link */
      if (j.redirect && /^https:\/\//.test(j.redirect)) {
        show(T('ক্লাসে নেওয়া হচ্ছে…', 'Taking you to the class…'), j.engine === 'zoom' ? T('ক্লাসটি Zoom-এ হচ্ছে।', 'This class is held on Zoom.') : T('ক্লাসটি মেন্টরের Google Meet / Zoom লিংকে হচ্ছে।', 'This class is held on the mentor\'s Google Meet / Zoom link.'), [{ t: T('ক্লাস খুলুন', 'Open the class'), href: j.redirect }]);
        if (!j.host && j.session) { try { await fetch('/api/me', { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' }, body: JSON.stringify({ op: 'room', act: 'attend', session_id: j.session }) }); } catch (e) { /* attendance never keeps a student out */ } }
        location.replace(j.redirect); return;
      }
      /* the server names the video engine behind the classroom (server/video.js). Only Daily.co has a player here so far;
         the day another engine is added, its player goes in beside this one and nothing else on the site changes. */
      if (j.engine && j.engine !== 'daily') { problem('ROOM_FAILED'); return; }
      await lib();
      await start(j);
    } catch (e) { if (call) await stop(); problem(''); }
    finally { busy = false; }
  };
  enter();
})();
