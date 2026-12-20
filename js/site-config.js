/* পাবলিক ওয়েবসাইটের সেটিংস: লোগো, ব্যানার, মেনু, লেখা, রং। অ্যাডমিন "Website settings" থেকে বদলানো যায়।
   ডেমোতে ব্রাউজারে (localStorage) জমা থাকে; আসল সিস্টেমে এই একই কাঠামো ব্যাকএন্ড/ডেটাবেজ থেকে আসবে। */
(function () {
  const KEY = 'chaatro_site_v1';
  const def = () => ({ brand: { name: '', logo: '', logoFooter: '', favicon: '', color: '', copyright: '', onboardVideo: '', social: {} }, bar: { on: false, text: { bn: '', en: '' }, link: '', bg: '#8C52FF' }, slides: {}, nav: { hidden: {} }, texts: { bn: {}, en: {} }, cadet: { img: '', bn: {}, en: {} } });
  let S = def();
  try { const raw = localStorage.getItem(KEY); if (raw) { const o = JSON.parse(raw); S = Object.assign(def(), o, { brand: Object.assign(def().brand, o.brand), bar: Object.assign(def().bar, o.bar), nav: Object.assign(def().nav, o.nav), texts: Object.assign(def().texts, o.texts), cadet: Object.assign(def().cadet, o.cadet) }); } } catch (e) { /* ignore */ }
  const mix = (hex, to, a) => { const h = hex.replace('#', ''), n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16), r = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * a)); return '#' + r.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const SITE = window.SITE = {
    data: S,
    def,
    noStore: false,   /* true while the admin panel shows the settings saved in the database: nothing is kept in this browser then */
    use(o) { S = o; SITE.data = S; SITE.apply(); },
    save() { if (SITE.noStore) return true; try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } },
    reset() { S = def(); SITE.data = S; if (!SITE.noStore) try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } SITE.apply(); },
    replace(o) { S = Object.assign(def(), o); SITE.data = S; SITE.save(); SITE.apply(); },
    /* রং, ফেভিকন ও ট্যাব-টাইটেল প্রয়োগ */
    apply() {
      const r = document.documentElement.style, c = S.brand.color;
      if (/^#[0-9a-f]{6}$/i.test(c || '')) { r.setProperty('--p', c); r.setProperty('--pd', mix(c, 0, .28)); r.setProperty('--pl', mix(c, 255, .9)); r.setProperty('--pxl', mix(c, 255, .96)); } else ['--p', '--pd', '--pl', '--pxl'].forEach(k => r.removeProperty(k));
      document.querySelectorAll('link[rel="icon"]').forEach(l => { if (!l.dataset.orig) l.dataset.orig = l.getAttribute('href'); l.setAttribute('href', S.brand.favicon || l.dataset.orig); });
    },
  };
  SITE.apply();

  /* On a real deployment the website settings come from the database: the admin panel's "Website settings" save to
     the `site` collection through /api/admin/data, and /api/public serves them back to everyone. We load them here and
     apply them, so whatever the admin saves shows on the public pages for every visitor. The localStorage read above
     is only an instant first paint / offline fallback; the database wins whenever it answers. */
  let dbRows = null;
  /* one record per part (brand, bar, nav, texts, slide_*) -> the shape the site reads; mirrors the admin panel's
     assembly in js/portal-admin-sync.js so what the admin sees and what the site shows stay identical. */
  const fromDB = rows => {
    const d = def();
    (rows || []).forEach(r => {
      if (!r || typeof r !== 'object' || typeof r.id !== 'string') return;
      const v = Object.assign({}, r); delete v.id;
      if (r.id.indexOf('slide_') === 0) d.slides[r.id.slice(6)] = v;
      else if (d[r.id]) d[r.id] = Object.assign(d[r.id], v);
    });
    return d;
  };
  const applyDB = () => {
    if (!dbRows || !dbRows.length) return;
    const A = window.CHAUTH;
    if (A && A.role === 'admin') return;   /* the admin panel manages SITE itself (js/portal-admin-sync.js) */
    SITE.noStore = true;                   /* the database is the source now: never write it back to this browser */
    SITE.use(fromDB(dbRows));
    const el = document.activeElement, typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName);
    if (!typing && window.CH && CH.rerender) CH.rerender();
  };
  const loadDB = async () => {
    try {
      const r = await fetch('/api/public', { cache: 'default' }); if (!r.ok) return;
      const j = await r.json(); if (!j || !j.ok || !Array.isArray(j.site)) return;
      window.CHPROOPEN = j.proOpen === true;   /* professional services open: the footer shows "Become a professional" (js/app.js) */
      window.CHHOL = Array.isArray(j.holidays) ? j.holidays : [];
      dbRows = j.site; applyDB();
      if (window.CHHOL.length && window.CH && CH.rerender && !(window.CHAUTH && CHAUTH.role === 'admin')) { const el = document.activeElement, typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName); if (!typing) CH.rerender(); }
    } catch (e) { /* keep localStorage / defaults */ }
  };
  loadDB();
  /* when the user signs in or out, re-apply the database settings for anyone who is not using the admin panel */
  window.addEventListener('chauth', () => { if (!(window.CHAUTH && CHAUTH.role === 'admin')) applyDB(); });
})();
