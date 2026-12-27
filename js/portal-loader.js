/* The portal scripts (student, mentor, admin: about 1.1 MB) are only needed by someone who is signed in or opening a portal page.
   A visitor who just reads the public pages no longer downloads them, so those pages open much faster.
   They are fetched here, together and in this exact order (the order matters: each file builds on the one before it).
   js/portal-boot.js stays LAST: when everything is in, it redraws the page if a portal page is open. */
(function () {
  'use strict';
  var LIST = ["js/portal-core.js","js/portal-student.js","js/portal-media.js","js/portal-export.js","js/portal-teacher.js","js/portal-admin.js","js/portal-site.js","js/portal-profile.js","js/portal-bundle.js","js/portal-access.js","js/portal-ids.js","js/portal-payout.js","js/portal-resched.js","js/portal-blog.js","js/portal-badge.js","js/portal-confirm.js","js/portal-appview.js","js/portal-gateway.js","js/portal-inst.js","js/portal-curr.js","js/portal-settings.js","js/portal-fav.js","js/portal-admin-real.js","js/portal-admin-sync.js","js/portal-admin-live.js","js/portal-classlink.js","js/portal-room.js","js/portal-teacher-live.js","js/portal-student-live.js","js/portal-auth.js","js/portal-demo.js","js/portal-affiliate.js","js/portal-pro.js","js/portal-next.js","js/portal-webinar.js","js/portal-video.js","js/portal-boot.js"];
  var pending = null, broken = false;
  /* pages that run on the portal code: the portals themselves and the page a student lands on after paying */
  var needed = function () { return /^#([stai]-|portal|eps-return)/.test(location.hash || ''); };
  /* ...but only for a signed-in person: a visitor who opens such an address is sent to the login page and needs none of it.
     While the sign-in is still being restored we wait; the 'chauth' event below asks again when it is known. */
  var wanted = function () { return needed() && (window.CHAUTH ? !!window.CHAUTH.user : true); };

  function load() {
    if (broken) return Promise.reject(new Error('portal scripts failed to load'));
    if (pending === true) return Promise.resolve();
    if (pending) return pending;
    if (window.PX) return Promise.resolve();               /* already on the page (a page that carries the portal scripts itself) */
    pending = new Promise(function (ok, no) {
      var left = LIST.length, bad = false;
      LIST.forEach(function (src, i) {
        var s = document.createElement('script');
        s.src = src; s.async = false;                       /* download together, run one after the other in this order */
        if (i === LIST.length - 1) s.setAttribute('data-portal-end', '1');
        s.onload = function () {
          if (--left === 0 && !bad) {
            pending = true; ok();
            /* a portal page was asked for while the code was on its way: draw it now that everything is in */
            if (/^#([stai]-|portal)/.test(location.hash || '') && window.CH && window.CH.rerender) window.CH.rerender();
          }
        };
        s.onerror = function () { if (!bad) { bad = true; broken = true; no(new Error('portal script failed: ' + src)); } };
        s.setAttribute('data-portal', '1');
        document.body.appendChild(s);
      });
    });
    pending.catch(function () { /* a later click or page change tries again */ });
    return pending;
  }
  /* ready: every portal script has run (or the page carries them itself, as in the tests). While they are on their way a portal page shows "Loading…". */
  window.CHPORTAL = { load: load, ready: function () { return !broken && (pending === true || (pending === null && !!window.PX)); }, needed: needed };

  var soon = function () { if (!window.CHPORTAL.ready() && !broken && (wanted() || (window.CHAUTH && window.CHAUTH.user))) load().catch(function () {}); };
  /* a signed-in person (they will probably open a portal) gets the code while the browser is idle; a portal page loads it at once */
  var idle = function () { if (wanted()) return load().catch(function () {}); var f = function () { soon(); }; (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 1200)); };
  window.addEventListener('hashchange', function () { if (wanted()) load().catch(function () {}); });
  window.addEventListener('chpage', function () { if (wanted()) load().catch(function () {}); });
  window.addEventListener('chauth', idle);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { if (wanted()) load().catch(function () {}); }); else if (wanted()) load().catch(function () {});
  window.addEventListener('load', function () { if (window.CHAUTH && window.CHAUTH.user) idle(); });
})();
