/* Free introductory (demo) class: the student / parent side, on the public site.
     - the "Request introductory class" button on a mentor's profile (drawn by js/app.js when the mentor offers it)
     - the booking window: log in first, then phone number, the mentor's course you care about, and one of the coming times
     - "#demo" (my demo classes) and "#demo-<id>" (one class: Join, Cancel). The class link shows only from 15 minutes before the class.
   Server: /api/me?demo=<mentor id> (times), POST /api/me {op:'demobook'|'democancel'|'demojoin'} (see server/demo.js).
   Nothing here touches checkout, courses or the portals. */
(function () {
  'use strict';
  var A = window.CHAUTH;
  var CHC = 'chaatro_demo_course';   /* the course whose button was pressed (chosen again in the window after login) */
  var CHK = 'chaatro_demo';   /* the mentor whose window was opened before the person had to log in */
  var timer = null;

  function B() { return window.CH && CH.lang() === 'bn'; }
  function T(bn, en) { return B() ? bn : en; }
  function esc(s) { return window.CH ? CH.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function L(o) { return window.CH ? CH.L(o) : (o && (o.en || o.bn)) || ''; }
  function num(x) { return window.CH ? CH.num(x) : String(x); }
  function who() { return A && A.user && !A.provisional ? A.user : null; }

  /* 10:30 -> 10:30 AM; 2026-12-16 -> Wed, 16 Dec 2026 (the dates are Bangladesh dates, written without a time zone shift) */
  function tm(t) { var h = +t.slice(0, 2); return num(((h % 12) || 12) + ':' + t.slice(3)) + ' ' + (h >= 12 ? 'PM' : 'AM'); }
  function dt(d) {
    var x = new Date(d + 'T00:00:00Z');
    return x.toLocaleDateString(B() ? 'bn-BD' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }
  function dtShort(d) { return new Date(d + 'T00:00:00Z').toLocaleDateString(B() ? 'bn-BD' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); }

  var ERR = {
    BAD_PHONE: ['সঠিক ফোন নম্বর দিন (যেমন 01712345678)।', 'Please enter a valid phone number (for example 01712345678).'],
    SLOT_GONE: ['এই সময়টি আর খালি নেই। অন্য একটি সময় বেছে নিন।', 'That time is no longer available. Please pick another.'],
    BAD_COURSE: ['একটি কোর্স বেছে নিন।', 'Please choose a course.'],
    ALREADY_BOOKED: ['এই মেন্টরের কাছে আপনার একটি ডেমো ক্লাস আগেই বুক করা আছে।', 'You already have a demo class booked with this mentor.'],
    TOO_MANY: ['আপনার অনেকগুলো ডেমো ক্লাস বুক করা আছে। আগেরগুলো শেষ হলে আবার চেষ্টা করুন।', 'You have several demo classes booked already. Try again after they finish.'],
    NOT_OFFERED: ['এই মেন্টর এখন ডেমো ক্লাস দিচ্ছেন না।', 'This mentor is not offering demo classes right now.'],
    OWN_CLASS: ['নিজের ডেমো ক্লাস বুক করা যায় না।', 'You cannot book your own demo class.'],
    FORBIDDEN: ['এই কাজটি করার অনুমতি নেই।', 'You are not allowed to do this.'],
    NOT_OPEN: ['ক্লাসের লিংক ক্লাস শুরুর ১৫ মিনিট আগে থেকে খুলবে।', 'The class link opens 15 minutes before the class.'],
    CLOSED: ['ক্লাসের সময় শেষ হয়ে গেছে।', 'The class time is over.'],
    NOT_ACTIVE: ['এই ক্লাসটি আর সক্রিয় নেই।', 'This class is no longer active.'],
    TOO_LATE: ['ক্লাস শুরু হয়ে গেছে, তাই বাতিল করা যায় না।', 'The class has started, so it cannot be cancelled.'],
    AUTH_REQUIRED: ['আবার লগইন করুন।', 'Please log in again.'],
    AUTH_INVALID: ['আবার লগইন করুন।', 'Please log in again.']
  };
  function errText(code) { var e = ERR[code]; return e ? T(e[0], e[1]) : T('এখন করা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।', 'Could not do that now. Check your connection and try again.'); }

  function call(path, body) {
    return A.token().then(function (tk) {
      if (!tk) return { status: 401, j: { ok: false, code: 'AUTH_REQUIRED' } };
      var h = { Authorization: 'Bearer ' + tk }; if (body) h['Content-Type'] = 'application/json';
      return fetch(path, { method: body ? 'POST' : 'GET', headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' })
        .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { status: r.status, j: j }; }); })
        .catch(function () { return { status: 0, j: null }; });
    });
  }

  /* ---------- the window ---------- */
  function box(html) { CH.openModal('<div class="dm-box">' + html + '</div>', 'dm-modal'); }
  function close() { CH.closeModal(); }

  function loginBox(tid) {
    box('<h3>' + T('ইন্ট্রোডাক্টরি ক্লাস রিকোয়েস্ট', 'Request an introductory class') + '</h3>'
      + '<p>' + T('ক্লাস বুক করতে আগে লগইন করুন। লগইনের পর আপনি আবার এই মেন্টরের পেজে ফিরে আসবেন।', 'Log in first to book. After you log in you come straight back to this mentor.') + '</p>'
      + '<div class="btns"><button type="button" class="btn btn-p btn-lg" data-google data-dm-login="' + esc(tid) + '">' + T('Google দিয়ে লগইন করুন', 'Log in with Google') + '</button>'
      + '<button type="button" class="btn btn-o" data-act="close">' + T('বন্ধ করুন', 'Close') + '</button></div>');
  }

  function open(tid, cid) {
    if (!who()) { try { sessionStorage.setItem(CHK, tid); if (cid) sessionStorage.setItem(CHC, cid); else sessionStorage.removeItem(CHC); } catch (e) {} loginBox(tid); return; }
    box('<h3>' + T('ইন্ট্রোডাক্টরি ক্লাস রিকোয়েস্ট', 'Request an introductory class') + '</h3><p class="mute" id="dm-load">' + T('সময়গুলো আনা হচ্ছে…', 'Loading the times…') + '</p>');
    call('/api/me?demo=' + encodeURIComponent(tid)).then(function (r) {
      var m = document.querySelector('.dm-box'); if (!m) return;
      if (!(r.status === 200 && r.j && r.j.ok)) { m.innerHTML = '<h3>' + T('ইন্ট্রোডাক্টরি ক্লাস', 'Introductory class') + '</h3><p>' + esc(errText(r.j && r.j.code)) + '</p><div class="btns"><button type="button" class="btn btn-p" data-act="close">OK</button></div>'; return; }
      var d = r.j;
      if (!d.on || !d.slots.length) { m.innerHTML = '<h3>' + T('ইন্ট্রোডাক্টরি ক্লাস', 'Introductory class') + '</h3><p>' + T('এই মুহূর্তে কোনো সময় খালি নেই। পরে আবার দেখুন।', 'There is no free time right now. Please check again later.') + '</p><div class="btns"><button type="button" class="btn btn-p" data-act="close">OK</button></div>'; return; }
      var days = {}, order = [];
      d.slots.forEach(function (s) { if (!days[s.date]) { days[s.date] = []; order.push(s.date); } days[s.date].push(s); });
      var phone = (A.user && A.user.phone) || '';
      var slots = order.map(function (day) {
        return '<div class="dm-day"><b>' + esc(dtShort(day)) + '</b><div class="dm-slots">' + days[day].map(function (s) {
          return '<label class="dm-slot"><input type="radio" name="slot" value="' + esc(s.date + '|' + s.time) + '"><span>' + tm(s.time) + ' · ' + num(s.mins) + ' ' + T('মিনিট', 'min') + '</span></label>';
        }).join('') + '</div></div>';
      }).join('');
      m.innerHTML = '<h3>' + T('ইন্ট্রোডাক্টরি ক্লাস রিকোয়েস্ট', 'Request an introductory class') + '</h3>'
        + '<p class="mute sm">' + T('এই ক্লাসটি সম্পূর্ণ ফ্রি। সময় বাংলাদেশ সময়ে।', 'This class is completely free. Times are Bangladesh time.') + '</p>'
        + '<form data-dm-form="' + esc(tid) + '" class="dm-form">'
        + '<div class="fld"><label>' + T('ফোন নম্বর', 'Phone number') + '</label><input name="phone" type="tel" inputmode="tel" required value="' + esc(phone) + '" placeholder="01712345678"></div>'
        + '<div class="fld"><label>' + T('কোন কোর্সে আগ্রহী', 'Course you are interested in') + '</label><select name="cid" required><option value="">' + T('একটি কোর্স বেছে নিন', 'Choose a course') + '</option>'
        + d.courses.map(function (c) { return '<option value="' + esc(c.id) + '"' + (cid && String(c.id) === String(cid) ? ' selected' : '') + '>' + esc(L(c.title)) + '</option>'; }).join('') + '</select></div>'
        + '<div class="fld"><label>' + T('সময় বেছে নিন', 'Pick a time') + '</label>' + slots + '</div>'
        + '<small class="err" data-dm-err role="alert"></small>'
        + '<div class="btns"><button type="submit" class="btn btn-p">' + T('ডেমো ক্লাস বুক করুন', 'Book demo class') + '</button><button type="button" class="btn btn-o" data-act="close">' + T('বাতিল', 'Cancel') + '</button></div></form>';
    });
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-demo]'); if (!b) return;
    e.preventDefault(); open(b.getAttribute('data-demo'), b.getAttribute('data-demo-course') || '');
  });

  document.addEventListener('submit', function (e) {
    var f = e.target.closest && e.target.closest('form[data-dm-form]'); if (!f) return;
    e.preventDefault();
    var er = f.querySelector('[data-dm-err]'), btn = f.querySelector('button[type=submit]'); er.textContent = '';
    var v = f.elements, slot = (v.slot && v.slot.value || '').split('|');
    if (!slot[1]) { er.textContent = T('একটি সময় বেছে নিন।', 'Please pick a time.'); return; }
    btn.disabled = true; var lbl = btn.textContent; btn.textContent = T('বুক করা হচ্ছে…', 'Booking…');
    call('/api/me', { op: 'demobook', tid: f.getAttribute('data-dm-form'), date: slot[0], time: slot[1], cid: v.cid.value, phone: v.phone.value.trim() }).then(function (r) {
      btn.disabled = false; btn.textContent = lbl;
      if (r.status === 200 && r.j && r.j.ok) {
        var bk = r.j.booking;
        if (window.CHOK) CHOK(T('আপনার ডেমো ক্লাস ' + dt(bk.date) + ', ' + tm(bk.time) + ' (বাংলাদেশ সময়) এ বুক হয়েছে। দুজনের কাছেই ইমেইল গেছে। ক্লাসের ১৫ মিনিট আগে আপনার ড্যাশবোর্ড থেকে “এখনই যোগ দিন” চাপুন।',
          'Your demo class is booked for ' + dt(bk.date) + ' at ' + tm(bk.time) + ' (Bangladesh time). Both of you got an e-mail. From 15 minutes before the class, press Join now on your dashboard.'),
          { title: T('ডেমো ক্লাস বুক হয়েছে', 'Demo class has been booked'), home: '#home', homeLabel: T('হোমে ফিরে যান', 'Return to home'), extra: '<p><a href="#demo-' + esc(bk.id) + '" data-act="close">' + T('আমার ডেমো ক্লাস দেখুন', 'View my demo class') + '</a></p>' });
        else close();
        return;
      }
      er.textContent = errText(r.j && r.j.code);
    });
  });

  /* ---------- #demo and #demo-<id> ---------- */
  var chip = function (s, why) {
    var k = s === 'booked' ? 'ok' : s === 'done' ? 'ok' : 'bad';
    var l = s === 'booked' ? T('আসন্ন', 'Upcoming') : s === 'done' ? T('সম্পন্ন', 'Done') : T('বাতিল', 'Cancelled');
    return '<span class="dm-chip dm-' + k + '">' + l + '</span>' + (why && s === 'cancelled' ? ' <small class="mute">' + esc(why) + '</small>' : '');
  };
  function root() { return document.getElementById('demo-root'); }
  function gate(html) { var r = root(); if (r) r.innerHTML = html; }
  function needLogin() {
    gate('<div class="dm-page"><h1>' + T('আমার ডেমো ক্লাস', 'My demo classes') + '</h1><p>' + T('দেখতে লগইন করুন।', 'Log in to see them.') + '</p><button type="button" class="btn btn-p" data-google>' + T('Google দিয়ে লগইন করুন', 'Log in with Google') + '</button></div>');
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  function drawOne(b) {
    var r = root(); if (!r) return;
    var info = b.status === 'booked'
      ? '<p>' + T('ক্লাসের ১৫ মিনিট আগে থেকে “এখনই যোগ দিন” বাটন চালু হবে। বাটনে চাপলে ক্লাস খুলবে ও আপনার যোগদান গোনা হবে। মেন্টর ও স্টুডেন্ট দুজন চাপলে ক্লাস সম্পন্ন ধরা হবে।', 'The Join now button turns on 15 minutes before the class. Pressing it opens the class and notes that you came. The class counts as completed when both the mentor and the student have pressed Join now.') + '</p>'
      : '';
    r.innerHTML = '<div class="dm-page"><p><a href="#demo">← ' + T('সব ডেমো ক্লাস', 'All demo classes') + '</a></p><h1>' + T('ইন্ট্রোডাক্টরি ক্লাস', 'Introductory class') + '</h1>'
      + '<div class="dm-card"><dl>'
      + '<dt>' + T('মেন্টর', 'Mentor') + '</dt><dd>' + esc(b.tname) + '</dd>'
      + '<dt>' + T('কোর্স', 'Course') + '</dt><dd>' + esc(L(b.ctitle)) + '</dd>'
      + '<dt>' + T('সময়', 'When') + '</dt><dd>' + esc(dt(b.date)) + ', ' + tm(b.time) + ' (' + num(b.mins) + ' ' + T('মিনিট', 'min') + ', ' + T('বাংলাদেশ সময়', 'Bangladesh time') + ')</dd>'
      + '<dt>' + T('অবস্থা', 'Status') + '</dt><dd>' + chip(b.status, b.why) + '</dd></dl>' + info
      + '<div class="btns">' + (b.status === 'booked' ? '<button type="button" class="btn btn-p" data-dm-join="' + esc(b.id) + '"' + (b.open ? '' : ' disabled') + '>' + T('এখনই যোগ দিন', 'Join now') + '</button>'
        + (b.side === 's' ? '<button type="button" class="btn btn-o" data-dm-cancel="' + esc(b.id) + '">' + T('বাতিল করুন', 'Cancel booking') + '</button>' : '') : '')
      + '</div><small class="err" data-dm-perr role="alert"></small></div></div>';
  }
  function drawList(rows) {
    var r = root(); if (!r) return;
    r.innerHTML = '<div class="dm-page"><h1>' + T('আমার ডেমো ক্লাস', 'My demo classes') + '</h1>'
      + (rows.length ? rows.map(function (b) {
        return '<a class="dm-card dm-row" href="#demo-' + esc(b.id) + '"><div><b>' + esc(b.tname) + '</b><small>' + esc(L(b.ctitle)) + '</small></div><div>' + esc(dt(b.date)) + ', ' + tm(b.time) + '</div><div>' + chip(b.status, '') + '</div></a>';
      }).join('') : '<p class="mute">' + T('এখনো কোনো ডেমো ক্লাস বুক করা হয়নি। মেন্টরের প্রোফাইল থেকে “ইন্ট্রোডাক্টরি ক্লাস রিকোয়েস্ট” চাপুন।', 'No demo class booked yet. Press “Request introductory class” on a mentor’s profile.') + '</p>') + '</div>';
  }
  function mount(id) {
    stop();
    if (!root()) return;
    if (!who()) { if (A && A.settled) needLogin(); else gate('<div class="dm-page"><p class="mute">' + T('লোড হচ্ছে…', 'Loading…') + '</p></div>'); return; }
    var go = function () {
      if (!root()) { stop(); return; }
      var q = id ? '/api/me?demoid=' + encodeURIComponent(id) : '/api/me?demomine=1';
      call(q).then(function (r) {
        if (!root()) return;
        if (!(r.status === 200 && r.j && r.j.ok)) { gate('<div class="dm-page"><p>' + esc(r.status === 404 ? T('ক্লাসটি পাওয়া যায়নি।', 'Class not found.') : errText(r.j && r.j.code)) + '</p></div>'); stop(); return; }
        if (id) { if (r.j.booking) drawOne(r.j.booking); else gate('<div class="dm-page"><p>' + T('ক্লাসটি পাওয়া যায়নি।', 'Class not found.') + '</p></div>'); } else drawList(r.j.bookings || []);
      });
    };
    go(); timer = setInterval(go, 30000);   /* the Join button wakes up by itself when the 15 minutes begin */
  }

  document.addEventListener('click', function (e) {
    var j = e.target.closest && e.target.closest('[data-dm-join]'), c = e.target.closest && e.target.closest('[data-dm-cancel]');
    if (j) {
      var w = window.open('', '_blank'); j.disabled = true;
      call('/api/me', { op: 'demojoin', id: j.getAttribute('data-dm-join') }).then(function (r) {
        j.disabled = false;
        if (r.status === 200 && r.j && r.j.link) { if (w) w.location = r.j.link; else location.href = r.j.link; return; }
        if (w) w.close(); var er = (j.closest('.dm-row2') || document).querySelector('[data-dm-perr]') || document.querySelector('[data-dm-perr]'); if (er) er.textContent = errText(r.j && r.j.code);
      });
    }
    if (c) {
      if (!window.confirm(T('এই ডেমো ক্লাসটি বাতিল করবেন?', 'Cancel this demo class?'))) return;
      c.disabled = true;
      call('/api/me', { op: 'democancel', id: c.getAttribute('data-dm-cancel') }).then(function (r) {
        c.disabled = false;
        if (r.status === 200 && r.j && r.j.ok) { mount(r.j.booking.id); return; }
        var er = document.querySelector('[data-dm-perr]'); if (er) er.textContent = errText(r.j && r.j.code);
      });
    }
  });

  /* back from Google after pressing the button on a mentor's page: open the window again */
  function resume() {
    var tid = ''; try { tid = sessionStorage.getItem(CHK) || ''; } catch (e) {}
    if (!tid || !who() || !window.CH || !document.querySelector('[data-demo="' + tid + '"]')) return;
    var cid = ''; try { cid = sessionStorage.getItem(CHC) || ''; sessionStorage.removeItem(CHK); sessionStorage.removeItem(CHC); } catch (e) {}
    open(tid, cid);
  }
  window.addEventListener('chauth', function () { setTimeout(resume, 400); });
  window.addEventListener('hashchange', function () { stop(); setTimeout(resume, 400); });
  setTimeout(resume, 1500);

  /* the student's upcoming classes, for the student portal: cb(list) */
  function upcoming(cb) { call('/api/me?demomine=1').then(function (r) { cb(r.status === 200 && r.j && r.j.ok ? (r.j.bookings || []).filter(function (b) { return b.status === 'booked'; }).reverse() : []); }); }
  window.CHDEMO = { mount: mount, open: open, upcoming: upcoming, fmt: function (b) { return dt(b.date) + ', ' + tm(b.time); } };
})();
