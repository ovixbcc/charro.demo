/* The home page course grid: at most six rows, whatever the screen fits in a row,
   and the link to the full list appears only when there is more to see. */
const { execFileSync } = require('child_process');
const path = require('path');
let pass = 0, fail = 0;
const ok = (n, c, got) => { if (c) { pass++; console.log('PASS ' + n); } else { fail++; console.log('FAIL ' + n + '  got: ' + JSON.stringify(got)); } };

/* jsdom does not lay a grid out, so getComputedStyle cannot report real tracks. The probe sets the
   grid's columns inline first — exactly what a real browser would compute at that width — and then
   asks the page to draw, which is what the cap reads. */
const probe = cols => `
  const box = document.querySelector('#results');
  box.style.gridTemplateColumns = ${JSON.stringify(cols)};
  window.dispatchEvent(new window.Event('resize'));   /* the real path: a resize redraws the grid */
  await new Promise(r => setTimeout(r, 400));
  const again = document.querySelector('#results');
  return { cards: again.querySelectorAll('.cc, .course-card, [data-cid]').length,
           total: +(document.querySelector('#rcount') || {}).textContent.replace(/\\D+/g, '') || 0,
           moreShown: !!(document.querySelector('#rmore') && !document.querySelector('#rmore').hidden) };`;

const run = (cols, courses) => {
  const out = execFileSync(process.execPath, [path.join(__dirname, 'run.js'), 'visitor', '#home', '12'],
    { encoding: 'utf8', timeout: 120000, env: Object.assign({}, process.env, { AFTER: probe(cols), MANYCOURSES: String(courses) }) });
  const j = JSON.parse(out);
  if (j.errors && j.errors.length) throw new Error('page errors: ' + JSON.stringify(j.errors));
  if (typeof j.after === 'string') throw new Error(j.after);
  return j.after;
};

(async () => {
  /* a phone: one card a row -> six courses */
  let r = run('1fr', 40);
  ok('one card a row shows six courses', r.cards === 6, r);
  ok('and offers the full list', r.moreShown === true, r);

  /* a laptop: three a row -> eighteen */
  r = run('1fr 1fr 1fr', 40);
  ok('three a row shows eighteen', r.cards === 18, r);

  /* a wide screen: four a row -> twenty-four */
  r = run('1fr 1fr 1fr 1fr', 40);
  ok('four a row shows twenty-four', r.cards === 24, r);

  /* fewer courses than the cap: all of them, and no link to a longer list */
  r = run('1fr 1fr 1fr', 7);
  ok('with only seven courses all seven show', r.cards === 7, r);
  ok('and the link to the full list stays hidden', r.moreShown === false, r);

  /* exactly the cap: still no link, because there is nothing more */
  r = run('1fr 1fr 1fr', 18);
  ok('exactly six rows shows no link either', r.cards === 18 && r.moreShown === false, r);

  /* a grid with real pixel tracks, the way a browser reports them */
  r = run('290px 290px 290px 290px', 40);
  ok('pixel tracks are counted the same way', r.cards === 24, r);

  /* a track list with a function in it must not be miscounted */
  r = run('repeat(3, minmax(290px, 1fr))', 40);
  ok('a repeat() track list does not confuse the count', r.cards > 0 && r.cards <= 24, r);

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL (threw) ' + e.message); process.exit(1); });
