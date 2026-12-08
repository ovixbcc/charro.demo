/* "View as" banner (super admin looking at a teacher's or student's account, read-only).
   Only does anything while CHAUTH.viewAs is set by js/supabase-auth.js. A red bar stays on top of every page with the person's name,
   the time left and the Exit button. At 0:00 the pass ends and the admin is taken back to the admin panel on their own. */
(function () {
  'use strict';
  const A = window.CHAUTH; if (!A || !A.viewAs) return;
  const V = A.viewAs, bn = () => { try { return window.CH && CH.lang() === 'bn'; } catch (e) { return false; } };
  const T = (b, e) => (bn() ? b : e);
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bar = document.createElement('div');
  bar.id = 'viewas-bar'; bar.setAttribute('role', 'status');
  document.documentElement.classList.add('viewas-on');
  const left = () => Math.max(0, V.exp - Date.now());
  const mmss = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const paint = () => {
    const role = V.user.role === 'teacher' ? T('মেন্টর', 'Mentor') : T('স্টুডেন্ট', 'Student');
    bar.innerHTML = '<span class="vab-t">👁 ' + T('আপনি দেখছেন: ', 'You are viewing as: ') + '<b>' + esc(V.user.name || V.user.email) + '</b> · ' + role + ' · ' + T('শুধু দেখা — কিছু বদলানো যাবে না', 'read-only — nothing can be changed') + '</span>'
      + '<span class="vab-r"><span class="vab-c">' + T('বাকি ', 'Left ') + mmss(left()) + '</span><button type="button" class="vab-x" data-viewas-exit="1">' + T('বের হয়ে আসুন', 'Exit') + '</button></span>';
  };
  const mount = () => { if (!document.body) return setTimeout(mount, 20); document.body.prepend(bar); paint(); };
  mount();
  let done = false;
  const stop = () => { if (done) return; done = true; A.stopViewAs(); };
  setInterval(() => { if (left() <= 0) stop(); else paint(); }, 1000);
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-viewas-exit]')) { e.preventDefault(); stop(); } });
  /* a refused change says why, instead of a vague "could not save" */
  const f0 = window.fetch;
  window.fetch = function () {
    return f0.apply(this, arguments).then(r => {
      if (r.status === 403) r.clone().json().then(j => { if (j && j.code === 'VIEW_ONLY' && A.notify) A.notify(T('শুধু-দেখার মোড: এখানে কিছু বদলানো বা পেমেন্ট করা যায় না।', 'View-only mode: nothing can be changed or paid here.'), true); }).catch(() => {});
      return r;
    });
  };
})();
