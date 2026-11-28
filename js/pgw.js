/* পেমেন্ট গেটওয়ের নন-সিক্রেট সেটিংস (চালু/বন্ধ, ডিফল্ট, নাম) — সিক্রেট কী কখনও এখানে থাকে না, সেগুলো সার্ভারে (Vercel Environment Variables) */
(function () {
  const K = 'chaatro_pgw_v1', def = () => ({ eps: { on: true, def: true, bn: 'EPS — বিকাশ, নগদ, কার্ড ও ব্যাংক', en: 'EPS — bKash, Nagad, cards & banking' } });
  let held = null;   /* set while the admin panel shows the settings saved in the database: nothing is kept in this browser then */
  const stored = () => { try { return JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { return null; } };
  const load = () => Object.assign(def(), held ? JSON.parse(JSON.stringify(held)) : stored() || {});
  window.PGW = { def, get: load, hold: d => { held = d; }, save: d => { if (held) { held = d; return; } try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) {} }, epsOn: () => !!load().eps.on };
})();
