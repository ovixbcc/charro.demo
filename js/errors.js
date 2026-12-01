/* Tell us when a page breaks.

   Until now an error in a student's browser was invisible: the page half-drew, they left, and nobody knew.
   This reports the error to /api/forms (type 'jserror'), which counts identical ones on a single record.

   What is NOT sent: no account id, no e-mail, no name, and the address without its query string, because a
   query string can carry a token. The role ("visitor" / "student" / "teacher" / "admin") is sent, because
   knowing which side of the site broke is most of the diagnosis.

   It is deliberately quiet: at most a few reports per page load, nothing for the noise a browser extension
   makes, and it never reports a failure of its own. */
(function () {
  'use strict';
  var MAX = 3, sent = 0, seen = {};
  /* a cross-origin script gives "Script error." with nothing useful; browser extensions are not our bug */
  var JUNK = /^script error\.?$/i;
  var EXT = /^(chrome|moz|safari|webkit)-extension:|^about:|extensions?\//i;

  function roleNow() {
    try {
      var A = window.CHAUTH;
      if (!A || !A.user) return 'visitor';
      if (!A.roleLoaded) return 'visitor';
      return A.role === 'admin' ? 'admin' : A.role === 'teacher' ? 'teacher' : 'student';
    } catch (e) { return 'visitor'; }
  }

  function report(msg, src, line, stack) {
    try {
      msg = String(msg == null ? '' : msg).slice(0, 300);
      src = String(src == null ? '' : src).slice(0, 200);
      if (!msg || JUNK.test(msg.trim()) || EXT.test(src)) return;
      if (sent >= MAX) return;
      var key = msg + '|' + src + '|' + line;
      if (seen[key]) return; seen[key] = 1; sent++;
      var body = { type: 'jserror', data: {
        msg: msg, src: src, line: line || 0,
        stack: String(stack == null ? '' : stack).slice(0, 1200),
        url: String(location.hash || '').slice(0, 120) ? (location.pathname + location.hash) : location.pathname,
        hash: String(location.hash || '').replace(/-[0-9a-f-]{8,}$/i, '-…').slice(0, 60),
        ua: String(navigator.userAgent || '').slice(0, 200),
        role: roleNow(),
      } };
      /* sendBeacon survives the page being closed; fetch is the fallback. Never await, never retry. */
      var json = JSON.stringify(body);
      if (navigator.sendBeacon) { navigator.sendBeacon('/api/forms', new Blob([json], { type: 'application/json' })); return; }
      fetch('/api/forms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json, keepalive: true }).catch(function () {});
    } catch (e) { /* a reporter that throws would be worse than the bug it reports */ }
  }

  window.addEventListener('error', function (e) {
    if (e && e.target && e.target !== window && e.target.tagName) {
      /* a picture or script that did not load: worth knowing, but it is not a crash */
      var u = String(e.target.currentSrc || e.target.src || '');
      if (u && !EXT.test(u)) report('failed to load ' + e.target.tagName.toLowerCase(), u.split('?')[0], 0, '');
      return;
    }
    report(e && e.message, e && e.filename, e && e.lineno, e && e.error && e.error.stack);
  }, true);

  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    report('unhandled promise: ' + (r && r.message ? r.message : String(r)), '', 0, r && r.stack);
  });
})();
