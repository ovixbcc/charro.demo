/* The admin sidebar: one Settings heading, which opens its pages underneath instead of going anywhere. */
const { execFileSync } = require('child_process');
const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

const page = (hash, probe) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'student', hash, '14'],
    { encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { AFTER: probe, ROLE: 'admin' }) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};

const LOOK = `const side = document.querySelector('.pt-side'); const sb = side.querySelector('[data-pgrp="settings"]'); const g = sb ? sb.closest('.pt-grp') : null;
  const h = g && g.querySelector('.pt-grp-h');
  return {
    headings: (side.textContent.match(/Settings/g) || []).length,
    groups: side.querySelectorAll('.pt-grp').length,
    topLinks: side.querySelectorAll('nav > a').length,
    heads: [...side.querySelectorAll('.pt-grp-h')].map(b => b.textContent.replace(/\\s+/g, ' ').trim()),
    allLinks: [...side.querySelectorAll('nav a')].map(a => a.getAttribute('href')),
    kids: g ? [...g.querySelectorAll('.pt-grp-i a')].map(a => a.textContent.replace(/\\s+/g, ' ').trim()) : [],
    open: !!(g && g.classList.contains('open')),
    here: !!(g && g.classList.contains('here')),
    hidden: !!(g && g.querySelector('.pt-grp-i').hidden),
    current: g ? [...g.querySelectorAll('.pt-grp-i a[aria-current]')].map(a => a.textContent.trim()) : [],
    isButton: !!(h && h.tagName === 'BUTTON'),
    noHref: !!(h && !h.getAttribute('href')),
    expanded: h ? h.getAttribute('aria-expanded') : null,
    tabBar: side.ownerDocument.querySelectorAll('.snav').length };`;

const CLICK = `const h = document.querySelector('[data-pgrp="settings"]'); const was = location.hash;
  h.click(); await new Promise(r => setTimeout(r, 350));
  const g = document.querySelector('[data-pgrp="settings"]').closest('.pt-grp');
  return { open: g.classList.contains('open'), hidden: g.querySelector('.pt-grp-i').hidden,
    sameHash: location.hash === was, expanded: g.querySelector('.pt-grp-h').getAttribute('aria-expanded') };`;

(() => {
  /* the duplicate is gone: one heading, one group */
  let r = page('#a-home', LOOK);
  ok('there is exactly one Settings heading in the sidebar', r.headings === 1, r.headings);
  ok('the other pages sit under a few headings too (Mentors, Courses, Classes, Money, …)', r.groups >= 6 && r.groups <= 9 && ['Mentors', 'Courses', 'Classes', 'Money', 'Marketing'].every(h => r.heads.includes(h)), r.heads);
  ok('no page was lost: every old page is still a link in the menu', ['applications', 'teachers', 'courses', 'students', 'classes', 'video', 'demo', 'holidays', 'payments', 'payouts', 'affiliates', 'webinars', 'professionals', 'analytics', 'content', 'support', 'reviews'].every(k => r.allLinks.includes('#a-' + k)) && new Set(r.allLinks).size === r.allLinks.length, r.allLinks);
  ok('every setting is inside it', r.kids.length >= 10, r.kids);
  ok('including the ones that used to sit loose in the list',
    r.kids.some(x => /Website/.test(x)) && r.kids.some(x => /Policies/.test(x)) && r.kids.some(x => /Site errors/.test(x)), r.kids);

  /* the heading opens a list; it is not a link to a page */
  ok('the heading is a button, not a link', r.isButton && r.noHref, r);
  ok('it says whether it is open, for a screen reader', r.expanded === 'false', r.expanded);
  ok('on an ordinary page it starts closed', r.open === false && r.hidden === true, r);
  ok('and is not highlighted', r.here === false, r.here);

  /* clicking it opens the list and leaves you where you were */
  const c = page('#a-home', CLICK);
  ok('clicking the heading opens the list', c.open === true && c.hidden === false, c);
  ok('and does not navigate away', c.sameHash === true, c);
  ok('and the screen reader is told it is open', c.expanded === 'true', c.expanded);

  /* on a settings page it opens itself and shows where you are */
  r = page('#a-settings', LOOK);
  ok('on a settings page the group opens itself', r.open === true && r.hidden === false, r);
  ok('the heading is highlighted while one of its pages is open', r.here === true, r.here);
  ok('and the page you are on is marked inside it', r.current.length === 1, r.current);

  /* the old row of tabs across the top of the page is gone */
  ok('the settings pages no longer repeat the list as tabs', r.tabBar === 0, r.tabBar);

  /* the working pages stay where they were */
  ok('only the dashboard and one-page headings stay loose in the list', r.topLinks >= 1 && r.topLinks <= 5, r.topLinks);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
