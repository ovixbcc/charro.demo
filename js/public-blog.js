/* The public site: show the blog posts the admin has published (loaded once, apart from the page itself).
   This used to live in js/portal-blog.js; the portal scripts are now fetched only for signed-in people (js/portal-loader.js),
   so the posts every visitor and search engine sees are loaded here. */
(function () {
  'use strict';
  if (typeof BLOG === 'undefined') return;
  const CATS = [['admission', 'ভর্তি প্রস্তুতি', 'Admission prep'], ['study', 'পড়ার কৌশল', 'Study tips'], ['exam', 'পরীক্ষা গাইড', 'Exam guide'], ['career', 'ক্যারিয়ার', 'Career'],
    ['parent', 'অভিভাবকদের জন্য', 'For parents'], ['tech', 'প্রযুক্তি', 'Technology'], ['story', 'সাফল্যের গল্প', 'Success story'], ['other', 'অন্যান্য', 'Other']];
  const bi = s => ({ bn: s, en: s }), today = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const fromServer = p => {
    const words = (p.blocks || []).map(b => b.p || '').join(' ').split(/\s+/).filter(Boolean).length, c = CATS.find(x => x[0] === p.cat) || CATS[7];
    return { id: 'bp' + p.id, date: p.date || today(), color: '#8C52FF', min: Math.max(1, Math.ceil(words / 180)), tag: { bn: c[1], en: c[2] }, title: bi(p.title), ex: bi(p.topic), body: (p.blocks || []).map(b => bi(b.p)).filter(x => x.bn), blocks: p.blocks || [], cover: p.cover, author: p.author, authorRole: p.by, tid: p.tid || '' };
  };
  (async () => {
    try {
      const r = await fetch('/api/public?blogs=1', { cache: 'default' }); if (!r.ok) return;
      const j = await r.json(); if (!j || !j.ok || !Array.isArray(j.blogs)) return;
      let added = 0; j.blogs.forEach(p => { const x = fromServer(p); if (!BLOG.some(b => b.id === x.id)) { BLOG.push(x); added++; } });
      if (added) { BLOG.sort((a, b) => String(b.date).localeCompare(String(a.date))); if ((/^#?(home|blog|post-.*|teacher-.*)?$/.test(location.hash) || /^\/(blog|mentor)(\/|$)/.test(location.pathname)) && window.CH && CH.rerender) CH.rerender(); }
    } catch (e) { /* the site works without the blog */ }
  })();
})();
