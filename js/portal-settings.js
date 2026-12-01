/* অ্যাডমিন: সেটিংসের ভেতরে প্রোগ্রাম, কুপন/প্রাইসিং, রেফারেল, স্টাফ ও অ্যাক্সেস, পলিসি, ডাটা এক্সপোর্ট ও ওয়েবসাইট সেটিংস */
(function () {
  'use strict';
  const PX = window.PX, { T } = PX;
  const MOVED = [['settings', 'সাধারণ ও পেমেন্ট', 'General & payments'], ['website', 'ওয়েবসাইট সেটিংস', 'Website settings'], ['gateway', 'পেমেন্ট গেটওয়ে (EPS)', 'Payment gateway (EPS)'], ['badges', 'ব্যাজ', 'Badges'], ['declog', 'সিদ্ধান্তের লগ', 'Decision log'], ['programs', 'প্রোগ্রাম, বিষয় ও কোর্স টাইপ', 'Programs, subjects & course types'], ['pricing', 'কুপন, রেফারেল ও প্রাইসিং', 'Coupons, referral & pricing'], ['referral', 'রেফারেল (স্টুডেন্ট ও টিচার)', 'Referral (students & teachers)'], ['staff', 'কর্মী ও অ্যাক্সেস', 'Staff & access'], ['policies', 'পলিসি', 'Policies'], ['errors', 'সাইটের এরর', 'Site errors'], ['export', 'ডাটা এক্সপোর্ট', 'Data export']];
  const keys = MOVED.map(m => m[0]);
  const prevNav = PX.nav.a;
  /* The settings pages used to collapse into a single "Settings" link that opened one of them, with a row of
     tabs across the top of the page. They are now a group in the sidebar instead: clicking the heading opens
     the whole list underneath it, so every setting is visible at once and the admin stays on the page they
     were on. The shell (js/portal-core.js and js/portal-admin-live.js) draws any nav entry carrying `group`. */
  const label = k => { const m = MOVED.find(x => x[0] === k); return m ? T(m[1], m[2]) : k; };
  PX.nav.a = () => {
    const l = prevNav(), k = l.filter(x => keys.includes(x.k)), rest = l.filter(x => !keys.includes(x.k));
    if (!k.length) return rest;
    /* keep them in the order they are listed above, not the order the nav happens to hold them in */
    const items = keys.map(key => k.find(x => x.k === key)).filter(Boolean)
      .map(x => Object.assign({}, x, { l: label(x.k) }));
    rest.push({ group: 'settings', l: T('সেটিংস', 'Settings'), i: 'menu', items });
    return rest;
  };
  /* the old row of tabs is gone: the sidebar group above does the same job without repeating it on the page */
})();
