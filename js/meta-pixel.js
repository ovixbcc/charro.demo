/* Meta Pixel. Loads only when the server says a Pixel ID is set (api/config.js reads NEXT_PUBLIC_META_PIXEL_ID, which is
   set for Vercel's Production environment only, so staging never loads it). Without an ID this file does nothing.

   window.MP.track(name, params, eventId)   send a standard event (queued until the pixel has loaded)
   window.MP.once(key, name, params)        same, but only once per page navigation (a re-render must not repeat it)
   window.MP.purchase(txn, amount, cid)     Purchase, once per order, remembered in this browser across refreshes
   window.MP.registered(user)               CompleteRegistration for a brand-new account, once per account

   PageView is sent on the first page and on every hash change (this is a one-page site, so a "page" is a hash route).
   Admin, teacher and institution portal pages are never reported. No name, e-mail or phone is ever sent. */
(function () {
  var id = null, state = 'wait', queue = [], nav = 1, seen = {};
  var CUR = 'BDT';
  var skip = function () { return /^#(a|t|i)-/.test(location.hash || ''); };
  var store = function (k) { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  var keep = function (k, v) { try { var l = store(k); if (l.indexOf(v) < 0) { l.push(v); localStorage.setItem(k, JSON.stringify(l.slice(-200))); } } catch (e) { /* ignore */ } };
  var has = function (k, v) { return store(k).indexOf(v) >= 0; };

  function send(name, params, eid) {
    try { if (eid) window.fbq('track', name, params || {}, { eventID: eid }); else window.fbq('track', name, params || {}); } catch (e) { /* never break the site */ }
  }
  function track(name, params, eid) {
    if (state === 'off') return;
    if (state === 'wait') { queue.push([name, params, eid]); return; }
    send(name, params, eid);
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

  window.MP = {
    get on() { return state === 'on'; },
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

  window.addEventListener('hashchange', function () { nav++; pageView(); });
  pageView();

  fetch('/api/config', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (c) {
    var v = c && c.metaPixelId ? String(c.metaPixelId) : '';
    if (!/^\d{6,20}$/.test(v)) { state = 'off'; queue = []; return; }
    id = v; install(); state = 'on';
    var q = queue; queue = []; q.forEach(function (x) { send(x[0], x[1], x[2]); });
  }).catch(function () { state = 'off'; queue = []; });
})();
