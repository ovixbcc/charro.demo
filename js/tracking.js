/* Site tracking: Meta Pixel and Google Tag Manager (which carries Google Analytics 4). Each loads only when the server says an
   ID is set (api/config.js reads NEXT_PUBLIC_META_PIXEL_ID and NEXT_PUBLIC_GTM_ID, set for Vercel's Production environment
   only, so staging never loads them). Without an ID this file does nothing. Every event below goes to both: the Pixel gets the
   Meta name, the dataLayer gets the matching GA4 name (page_view, view_item, begin_checkout, purchase, sign_up).

   window.MP.track(name, params, eventId)   send a standard event (queued until the pixel has loaded)
   window.MP.once(key, name, params)        same, but only once per page navigation (a re-render must not repeat it)
   window.MP.purchase(txn, amount, cid)     Purchase, once per order, remembered in this browser across refreshes
   window.MP.registered(user)               CompleteRegistration for a brand-new account, once per account
   window.MP.internal(true)                 mark THIS browser as staff: nothing is loaded or sent from it any more (see below)
   window.MP.attribution()                  { first, last } = where this visitor came from (see ATTRIBUTION below); sent with forms, the first sign-in and every checkout
   window.MP.lead(kind, ref)                a form was saved: kind 'mentor' | 'institution' (Meta Lead + GA4 generate_lead) or 'contact' (Meta Contact + GA4 generate_lead); once per ref

   Debug: open the site with ?track_debug=1 (before or after the #) and every event is printed in the browser console with its
   name, parameters and event ID, even where no Pixel or GTM ID is set (staging). It stays on for this tab; ?track_debug=0 turns it off.

   PageView is sent on the first page and on every hash change (this is a one-page site, so a "page" is a hash route).
   Admin, teacher and institution portal pages are never reported. No name, e-mail or phone is ever sent. */
(function () {
  var id = null, gtm = null, pxOn = false, state = 'wait', queue = [], nav = 1, seen = {};
  var CUR = 'BDT';
  /* debug switch: ?track_debug=1 anywhere in the address (before or inside the # part); remembered for this tab only */
  var DEBUG = false;
  try {
    var dm = /[?&]track_debug=([01])/.exec((location.search || '') + '&' + (location.hash || ''));
    if (dm) { if (dm[1] === '1') sessionStorage.setItem('chaatro_track_debug', '1'); else sessionStorage.removeItem('chaatro_track_debug'); }
    DEBUG = sessionStorage.getItem('chaatro_track_debug') === '1';
  } catch (e) { /* ignore */ }
  /* Staff browsers are never measured. A cookie "chaatro_internal=1" (kept for ~2 years, and on chaatro.com + its sub-domains such as staging) is set the first time an
     admin account signs in on this browser (js/supabase-auth.js calls MP.internal(true)) and it is NOT removed when they sign out, so the browser stays out of the numbers.
     With the cookie, neither Meta Pixel nor Google Tag Manager / GA4 is even loaded. By hand: ?track_internal=1 marks any browser (a staff laptop that never signs in as admin),
     ?track_internal=0 removes the mark. The cookie holds no personal data. ?track_debug=1 still prints what WOULD have been sent, so staff can test. */
  var IK = 'chaatro_internal';
  var INTERNAL = false;
  var cookieOn = function () { return /(?:^|;\s*)chaatro_internal=1(?:;|$)/.test(document.cookie || ''); };
  var markInternal = function (on) {
    try {
      var host = location.hostname, dom = /(^|\.)chaatro\.com$/.test(host) ? '; Domain=.chaatro.com' : '';
      document.cookie = IK + '=' + (on ? '1' : '') + '; Path=/; Max-Age=' + (on ? 63072000 : 0) + dom + '; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
      if (!on) document.cookie = IK + '=; Path=/; Max-Age=0';   /* also a copy made without the domain */
      if (on) localStorage.setItem(IK, '1'); else localStorage.removeItem(IK);   /* a second copy, for a browser that drops cookies */
    } catch (e) { /* ignore */ }
  };
  try {
    var im = /[?&]track_internal=([01])/.exec((location.search || '') + '&' + (location.hash || ''));
    if (im) markInternal(im[1] === '1');
    INTERNAL = cookieOn() || localStorage.getItem(IK) === '1';
  } catch (e) { /* ignore */ }
  var say = function () { try { if (DEBUG && window.console) console.log.apply(console, ['[MP]'].concat([].slice.call(arguments))); } catch (e) { /* ignore */ } };
  var skip = function () { return /^#(a|t|i)-/.test(location.hash || ''); };
  var store = function (k) { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  var keep = function (k, v) { try { var l = store(k); if (l.indexOf(v) < 0) { l.push(v); localStorage.setItem(k, JSON.stringify(l.slice(-200))); } } catch (e) { /* ignore */ } };
  var has = function (k, v) { return store(k).indexOf(v) >= 0; };

  function send(name, params, eid) {
    try {
      var clean = {}; Object.keys(params || {}).forEach(function (k) { if (k.charAt(0) !== '_') clean[k] = params[k]; });   /* keys starting with _ are for GA4 only */
      params = clean; if (eid) window.fbq('track', name, params || {}, { eventID: eid }); else window.fbq('track', name, params || {}); } catch (e) { /* never break the site */ }
  }
  /* the same event for Google Analytics 4, through the dataLayer that Tag Manager reads */
  function ga(name, p, eid, dry) {
    try {
      /* dry = only print what would be sent (debug mode where Tag Manager is not loaded) */
      var dl = dry ? { push: function (o) { if (o && o.ecommerce !== null) say('GA4 dataLayer ->', JSON.stringify(o)); } } : (window.dataLayer = window.dataLayer || []);
      p = p || {};
      var item = function () { var it = { item_id: String((p.content_ids || [])[0] || ''), quantity: 1 }; if (p.content_name) it.item_name = String(p.content_name); if (p.value != null && name !== 'Purchase') it.price = Number(p.value); return it; };
      var shop = function (ev, extra) { dl.push({ ecommerce: null }); dl.push({ event: ev, ecommerce: Object.assign({ currency: p.currency || CUR, value: Number(p.value) || 0, items: [item()] }, extra || {}) }); };
      if (name === 'PageView') setTimeout(function () { dl.push({ event: 'page_view', page_path: location.hash || (location.pathname !== '/' ? location.pathname : '#home'), page_location: location.href, page_title: document.title }); }, 150);
      else if (name === 'ViewContent') shop('view_item');
      else if (name === 'InitiateCheckout') shop('begin_checkout');
      else if (name === 'Purchase') shop('purchase', { transaction_id: String(eid || '').replace(/^purchase-/, '') });
      else if (name === 'CompleteRegistration') dl.push({ event: 'sign_up', method: 'google' });
      else if ((name === 'Lead' || name === 'Contact') && p._lead) dl.push({ event: 'generate_lead', lead_type: String(p._lead), event_id: String(eid || '') });
    } catch (e) { /* never break the site */ }
  }
  function emit(name, params, eid) { if (pxOn) send(name, params, eid); if (gtm) ga(name, params, eid); }
  function track(name, params, eid) {
    if (DEBUG) { var shown = {}; Object.keys(params || {}).forEach(function (k) { if (k.charAt(0) !== '_') shown[k] = params[k]; }); say('Meta Pixel ->', name, JSON.stringify(shown), 'event ID:', eid || '(none)', '| pixel loaded:', pxOn, '| GTM loaded:', !!gtm); ga(name, params, eid, true); }
    if (state === 'off') return;
    if (state === 'wait') { queue.push([name, params, eid]); return; }
    emit(name, params, eid);
  }
  function install() {
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', id);
  }
  function pageView() { if (!skip()) track('PageView'); }

  if (INTERNAL) state = 'off';   /* staff browser: nothing starts (the debug printout below still works) */
  /* ---- ATTRIBUTION: where did this visitor come from? ------------------------------------------------------------------------------
     On every page load (and every # route change) the address is read, before and inside the # part, for utm_source, utm_medium, utm_campaign, utm_content,
     utm_term, fbclid and gclid; the outside page (document.referrer, if it is another site) and the landing page are noted too.
     Two records are kept in localStorage for 90 days:
       first = the first visit ever seen (any visit, even a direct one)
       last  = the latest visit that carried a utm, fbclid or gclid; a plain visit never replaces it
     The server cleans what the browser sends (server/attribution.js). Staff browsers keep nothing. Nothing here can break a page. */
  var AKEY = 'chaatro_attr', A90 = 90 * 86400000, AIDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid'];
  var atLoad = function () { try { var o = JSON.parse(localStorage.getItem(AKEY) || 'null') || {}, now = Date.now(); ['first', 'last'].forEach(function (k) { var t = o[k] && Date.parse(o[k].at); if (!(t > now - A90 && t <= now + 86400000)) delete o[k]; }); return o; } catch (e) { return {}; } };
  var captured = '';
  var capture = function () {
    try {
      if (INTERNAL) return;
      var q = (location.search || '') + '&' + (location.hash || ''), cur = {}, src = false;
      AIDS.forEach(function (k) { var m = new RegExp('[?&]' + k + '=([^&#]*)').exec(q); if (m) { var v; try { v = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) { v = m[1]; } v = v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 200); if (v) { cur[k] = v; src = true; } } });
      var sig = JSON.stringify(cur) + '|' + (src ? '' : 'plain'); if (src && sig === captured) return; if (!src && captured) return; captured = sig;   /* the same address is read once per page load */
      try { var rf = document.referrer ? new URL(document.referrer) : null; if (rf && rf.hostname && rf.hostname !== location.hostname) cur.referrer = (rf.hostname + rf.pathname).slice(0, 200); } catch (e) { /* ignore */ }
      var hr = (location.hash || '').split('?')[0]; cur.landing = ((location.pathname || '/') + (/^#[A-Za-z0-9_-]{1,60}$/.test(hr) ? hr : '')).slice(0, 200);   /* never keep a sign-in token that sits in the # part */
      cur.at = new Date().toISOString();
      var o = atLoad();
      if (!o.first) o.first = cur;
      if (src) o.last = cur;
      localStorage.setItem(AKEY, JSON.stringify(o));
    } catch (e) { /* ignore */ }
  };
  capture(); window.addEventListener('hashchange', capture);
  window.MP = {
    attribution: function () { try { var o = atLoad(), r = {}; if (o.first) r.first = o.first; if (o.last) r.last = o.last; return r; } catch (e) { return {}; } },
    internal: function (on) {
      try {
        if (on !== true) return;
        markInternal(true);
        if (!INTERNAL) { INTERNAL = true; state = 'off'; queue = []; pxOn = false; gtm = null; say('this browser is now marked as staff: nothing is sent from it'); }
      } catch (e) { /* ignore */ }
    },
    get internal_() { return INTERNAL; },
    get on() { return pxOn; },
    get gtm() { return !!gtm; },
    track: track,
    once: function (key, name, params, eid) { if (seen[key] === nav) return; seen[key] = nav; track(name, params, eid); },
    purchase: function (txn, amount, cid) {
      amount = Number(amount); txn = String(txn || '');
      if (!txn || !(amount > 0) || has('chaatro_px_purchases', txn)) return;
      keep('chaatro_px_purchases', txn);
      var p = { value: amount, currency: CUR, content_type: 'product', num_items: 1 };
      if (cid) p.content_ids = [String(cid)];
      track('Purchase', p, 'purchase-' + txn);
    },
    lead: function (kind, ref) {
      try {
        var k = String(kind || ''), r = String(ref || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
        if (k !== 'mentor' && k !== 'institution' && k !== 'contact') return;
        /* mentor and institution forms have a reference from the server; a contact message has none, so it gets a random one */
        if (!r) { if (k !== 'contact') return; r = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
        var eid = (k === 'contact' ? 'contact-' : 'lead-') + r;
        if (has('chaatro_px_leads', eid)) return;   /* once per saved form, even if the page is shown again */
        keep('chaatro_px_leads', eid);
        if (k === 'contact') track('Contact', { content_name: 'Contact form', _lead: 'contact' }, eid);
        else track('Lead', { content_name: k === 'mentor' ? 'Mentor application' : 'Institution application', _lead: k }, eid);
      } catch (e) { /* ignore */ }
    },
    registered: function (u) {
      try {
        if (!u || !u.id || !u.created_at) return;
        var made = Date.parse(u.created_at), last = Date.parse(u.last_sign_in_at || u.created_at);
        /* new = first sign-in (created and signed in within a minute of each other) and made in the last 15 minutes */
        if (!(made > 0) || Math.abs(last - made) > 60000 || Date.now() - made > 15 * 60000) return;
        if (has('chaatro_px_reg', u.id)) return;
        keep('chaatro_px_reg', u.id);
        track('CompleteRegistration', { status: true }, 'reg-' + u.id);
      } catch (e) { /* ignore */ }
    },
  };

  /* a new page = a #-change, or a clean-address page opened by a click or the back button ('chpage', sent by js/app.js); the same address is never counted twice */
  var lastHref = location.href;
  function newPage() { if (location.href === lastHref) return; lastHref = location.href; nav++; pageView(); }
  window.addEventListener('hashchange', newPage); window.addEventListener('chpage', newPage);
  pageView();

  function loadGtm(i) {
    (function (w, d, s, l) { w[l] = w[l] || []; w[l].push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' }); var f = d.getElementsByTagName(s)[0], j = d.createElement(s); j.async = true; j.src = 'https://www.googletagmanager.com/gtm.js?id=' + i; f.parentNode.insertBefore(j, f); })(window, document, 'script', 'dataLayer');
  }
  if (INTERNAL) { say('staff browser (cookie chaatro_internal): Meta Pixel and GA4 are not loaded'); return; }
  fetch('/api/config', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (c) {
    var v = c && c.metaPixelId ? String(c.metaPixelId) : '', g = c && c.gtmId ? String(c.gtmId) : '';
    if (/^\d{6,20}$/.test(v)) { id = v; install(); pxOn = true; }
    if (/^GTM-[A-Z0-9]{4,10}$/.test(g)) { gtm = g; window.dataLayer = window.dataLayer || []; }
    if (!pxOn && !gtm) { state = 'off'; queue = []; return; }
    state = 'on';
    var q = queue; queue = []; q.forEach(function (x) { emit(x[0], x[1], x[2]); });
    if (gtm) loadGtm(gtm);
  }).catch(function () { state = 'off'; queue = []; });
})();
