/* The Cadet College admission page content: what the admin saved (Website settings -> Cadet page) joined with the built-in
   text (js/i18n.js, keys cd_*). ONE file used by the search-engine page (server/pages.js) and by the website (js/app.js),
   so both always show the same words. Nothing here touches the database or the page.

   record (saved by the admin, part "cadet" of the site settings):
     { id: 'cadet', img: '<hero image>', bn: L, en: L }
     L = { title, desc, h1, lead, alt, updated: 'YYYY-MM-DD', facts: [text], sections: [{ h, p }], faq: [{ q, a }] }
   An empty field or an empty list means "use the built-in text", so the page is never empty.
   Formatted text ("p" and the FAQ answer) may carry **bold**, *italic* and lines starting with "- " (a bullet list). */
(function (root) {
  'use strict';
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const BN = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  const MON = {
    bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  };
  const s = v => (typeof v === 'string' ? v.trim() : '');
  const list = a => (Array.isArray(a) ? a : []);
  const esc = x => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* the text of the page as it is built in (what an empty admin field falls back to) */
  function defaults(I) {
    const d = k => (I && I[k]) || '';
    const bullets = ks => ks.map(k => '- ' + d(k)).join('\n');
    return {
      title: d('cd_title'), desc: d('cd_desc'), h1: d('cd_h1'), lead: d('cd_lead'),
      sections: [
        { h: d('cd_t1'), p: d('cd_p1') },
        { h: d('cd_t2'), p: bullets(['cd_s1', 'cd_s2', 'cd_s3', 'cd_s4']) + '\n\n' + d('cd_p2') },
        { h: d('cd_t3'), p: bullets(['cd_c1', 'cd_c2', 'cd_c3', 'cd_c4']) },
      ],
      faq: [1, 2, 3, 4].map(i => ({ q: d('cd_q' + i), a: d('cd_a' + i) })),
    };
  }

  /* -> what the page shows, for one language */
  function resolve(rec, lang, I) {
    const r = rec && typeof rec === 'object' ? rec : {}, o = r[lang] && typeof r[lang] === 'object' ? r[lang] : {}, D = defaults(I);
    const sections = list(o.sections).map(x => ({ h: s(x && x.h), p: s(x && x.p) })).filter(x => x.h || x.p);
    const faq = list(o.faq).map(x => ({ q: s(x && x.q), a: s(x && x.a) })).filter(x => x.q && x.a);
    const h1 = s(o.h1) || D.h1;
    return {
      title: s(o.title) || D.title, desc: s(o.desc) || D.desc, h1, lead: s(o.lead) || D.lead,
      img: typeof r.img === 'string' ? r.img : '', alt: s(o.alt) || h1,
      updated: DATE.test(s(o.updated)) ? s(o.updated) : '',
      facts: list(o.facts).map(s).filter(Boolean),
      sections: sections.length ? sections : D.sections,
      faq: faq.length ? faq : D.faq,
      defaults: D,
    };
  }

  const num = (x, lang) => (lang === 'bn' ? String(x).replace(/\d/g, c => BN[c]) : String(x));
  function dateText(iso, lang) {
    if (!DATE.test(iso || '')) return '';
    const p = iso.split('-').map(Number);
    return num(p[2], lang) + ' ' + MON[lang === 'bn' ? 'bn' : 'en'][p[1] - 1] + (lang === 'bn' ? ' ' : ', ') + num(p[0], lang);
  }

  /* simple marks to HTML. The text is escaped FIRST, so nothing typed in the admin can become HTML. */
  const inline = x => esc(x).replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\n]+)\*/g, '<i>$1</i>');
  function rich(txt) {
    const out = []; let items = [], para = [];
    const flush = () => { if (items.length) { out.push('<ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>'); items = []; } if (para.length) { out.push('<p>' + para.join('<br>') + '</p>'); para = []; } };
    String(txt == null ? '' : txt).split(/\r?\n/).forEach(l => { const m = /^\s*[-•]\s+(.*)$/.exec(l); if (m) { if (para.length) flush(); items.push(inline(m[1])); } else if (!l.trim()) flush(); else { if (items.length) flush(); para.push(inline(l.trim())); } });
    flush(); return out.join('');
  }
  const plain = txt => String(txt == null ? '' : txt).replace(/\*\*?/g, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim();

  /* the "at a glance" box and the sections: the same markup on the server and in the website */
  function factsHtml(R, lang) {
    if (!R.facts.length && !R.updated) return '';
    const t = lang === 'bn' ? ['এক নজরে', 'সর্বশেষ আপডেট'] : ['At a glance', 'Last updated'];
    return '<aside class="cd-facts" aria-label="' + esc(t[0]) + '"><h2>' + esc(t[0]) + '</h2>' +
      (R.facts.length ? '<ul>' + R.facts.map(f => '<li>' + inline(f) + '</li>').join('') + '</ul>' : '') +
      (R.updated ? '<p class="cd-upd">' + esc(t[1]) + ': <time datetime="' + esc(R.updated) + '">' + esc(dateText(R.updated, lang)) + '</time></p>' : '') + '</aside>';
  }
  const sectionsHtml = R => R.sections.map(x => '<section class="cd-sec">' + (x.h ? '<h2>' + esc(x.h) + '</h2>' : '') + rich(x.p) + '</section>').join('');
  /* the hero picture: the admin's own picture only (the built-in page has none) */
  const heroHtml = R => (R.img ? '<img class="cd-hero" src="' + esc(R.img) + '" alt="' + esc(R.alt) + '" decoding="async">' : '');

  root.CHCADET = { resolve, defaults, rich, plain, dateText, factsHtml, sectionsHtml, heroHtml, esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CHCADET;
})(typeof window !== 'undefined' ? window : this);
