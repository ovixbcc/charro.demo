/* The home page animation: a 12-second silent loop told with dots. A worried child before an exam, a mentor (the big
   purple dot) arrives, 1-to-1, then a batch of 7, then a confident child. The markup and captions come from app.js;
   this file only moves things. It rests while off screen, and shows the last scene to anyone who asks for less motion. */
(function () {
  'use strict';
  const DUR = 12, CUTS = [0, 3, 5, 7.5, 10];   /* where each caption starts */
  const KIDS = ['#FF8A3D', '#17B890', '#2F9BFF', '#FF5C8A', '#FFC53D', '#8BC34A', '#00BCD4'];
  const cl = x => Math.max(0, Math.min(1, x));
  const ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
  const p = (t, a, b) => ease((t - a) / (b - a));
  const mix = (a, b, k) => a + (b - a) * k;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const move = (n, x, y, s, o) => { n.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(s == null ? 1 : s).toFixed(3)})`); if (o != null) n.setAttribute('opacity', cl(o).toFixed(3)); };

  function build(svg, names) {
    svg.textContent = '';
    const S = {};
    const label = (g, text, y) => { const x = el('text', { y, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: '#4A4363' }, g); x.textContent = text; return x; };
    S.lines = el('g', { fill: 'none', stroke: '#C9ADFF', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
    S.one = el('path', { d: 'M135 130H235', 'stroke-dasharray': '1 9', 'stroke-width': 4 }, S.lines);
    S.spokes = KIDS.map(() => el('path', {}, S.lines));
    S.rings = [0, 1, 2].map(() => el('circle', { r: 40, fill: 'none', stroke: '#8C52FF', 'stroke-width': 1.5 }, svg));
    S.pulses = Array.from({ length: 7 }, () => el('circle', { r: 4, fill: '#8C52FF' }, svg));
    S.chips = ['Cadet', 'Medical', 'BUET', 'SSC', 'HSC'].map(n => { const g = el('g', {}, svg); el('rect', { x: -32, y: -13, width: 64, height: 26, rx: 13, fill: '#fff', stroke: '#D8C6FB', 'stroke-width': 1.5 }, g); const x = el('text', { y: 4.5, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: '#5B2BD6' }, g); x.textContent = n; return g; });
    S.parent = el('g', {}, svg); el('circle', { r: 23, fill: '#3A3354' }, S.parent); label(S.parent, names.parent, 41);
    S.kids = KIDS.slice(1).concat(KIDS[0]).map((c, i) => { const g = el('g', {}, svg); el('circle', { r: 15, fill: KIDS[i || 3] }, g); return g; });
    S.child = el('g', {}, svg); el('circle', { r: 21, fill: KIDS[0] }, S.child);
    el('circle', { cx: -7, cy: -4, r: 2.4, fill: '#fff' }, S.child); el('circle', { cx: 7, cy: -4, r: 2.4, fill: '#fff' }, S.child);
    S.mouth = el('path', { fill: 'none', stroke: '#fff', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, S.child);
    S.childName = label(S.child, names.child, 40);
    S.mentor = el('g', {}, svg); el('circle', { r: 34, fill: '#8C52FF' }, S.mentor);
    const star = el('path', { d: 'M0-14 4-5l10 1-8 7 3 10-9-6-9 6 3-10-8-7 10-1z', fill: '#fff' }, S.mentor); star.setAttribute('opacity', '.95');
    label(S.mentor, names.mentor, 53);
    S.sparks = Array.from({ length: 10 }, (_, i) => el('circle', { r: 3.5, fill: KIDS[i % 7] }, svg));
    return S;
  }

  function paint(S, t) {
    const care = p(t, 3, 4.2), oneOn = p(t, 5, 5.8) * (1 - p(t, 7.3, 7.8)), group = p(t, 7.5, 8.4) * (1 - p(t, 9.8, 10.3)), win = p(t, 10, 11);
    const fade = p(t, 0, .35) * (1 - p(t, 11.7, 12));
    /* the child: trembles while worried, moves beside the mentor, ends in the middle */
    const worry = 1 - p(t, 3.4, 4.6);
    let cx = 180, cy = 150; cx = mix(cx, 225, care); cx = mix(cx, 260, p(t, 5, 5.8)); cy = mix(cy, 130, p(t, 5, 5.8));
    cx = mix(cx, 180, p(t, 7.4, 8.2)); cy = mix(cy, 224, p(t, 7.4, 8.2)); cy = mix(cy, 140, win); cx = mix(cx, 215, win);
    move(S.child, cx + Math.sin(t * 38) * 2.2 * worry, cy - Math.abs(Math.sin(t * 7)) * 6 * group, mix(1 - .25 * group, 1.45, win), fade);
    const smile = mix(mix(-7, 2, p(t, 3.6, 4.6)), 10, win);
    S.mouth.setAttribute('d', `M-8 ${7 - smile / 4}Q0 ${7 + smile} 8 ${7 - smile / 4}`);
    S.childName.setAttribute('opacity', (1 - p(t, 7.3, 7.8) + win).toFixed(2));
    /* the parent stands by until the class starts, and is back to see the result */
    move(S.parent, mix(105, 62, care), 160, 1, fade * (1 - p(t, 4.8, 5.4)));
    /* the mentor arrives from the right */
    let mx = mix(430, 130, p(t, 2.9, 4.2)), my = 145; mx = mix(mx, 100, p(t, 5, 5.8)); my = mix(my, 130, p(t, 5, 5.8));
    mx = mix(mx, 180, p(t, 7.4, 8.2)); my = mix(my, 72, p(t, 7.4, 8.2)); mx = mix(mx, 105, win); my = mix(my, 140, win);
    move(S.mentor, mx, my, 1, fade * p(t, 2.9, 3.3));
    const SEATS = [[66, 74], [180, 40], [300, 92], [272, 226], [88, 232]];   /* clear of the two dots in the middle */
    S.chips.forEach((g, i) => {
      const [x, y] = SEATS[i], far = 1 + .3 * (1 - p(t, .2, 1.6));
      move(g, 180 + (x - 180) * far, 140 + (y - 140) * far + Math.sin(t * 1.8 + i * 1.3) * 4, p(t, .15 + i * .22, .7 + i * .22), fade * (1 - p(t, 3.2, 4.2)));
    });
    S.rings.forEach((c, i) => {
      const k = ((t * .7 + i / 3) % 1);
      c.setAttribute('cx', (mx + cx) / 2); c.setAttribute('cy', 145); c.setAttribute('r', 55 + k * 80);
      c.setAttribute('opacity', (care * (1 - p(t, 4.8, 5.3)) * (1 - k) * .55).toFixed(3));
    });
    S.one.setAttribute('opacity', oneOn.toFixed(3));
    S.kids.forEach((g, i) => {
      const own = i === 3;   /* the middle seat is the child's */
      const x = 42 + i * 46, y = 224 - Math.sin(i / 6 * Math.PI) * 0, hop = Math.max(0, Math.sin(t * 6 - i * .9)) * 11;
      const show = own ? 0 : p(t, 7.6 + i * .09, 8.2 + i * .09) * (1 - p(t, 9.8, 10.3));
      move(g, x, y - hop, .95, show);
      S.spokes[i].setAttribute('d', `M180 134L${x} ${y - 20}`); S.spokes[i].setAttribute('opacity', (group * .9).toFixed(3));
    });
    S.pulses.forEach((c, i) => {
      let x = 0, y = 0, o = 0;
      if (oneOn > .01 && i < 2) { const k = (t * .9 + i / 2) % 1; x = i ? mix(225, 140, k) : mix(140, 225, k); y = 130; o = oneOn; c.setAttribute('fill', i ? KIDS[0] : '#8C52FF'); }
      else if (group > .01) { const k = (t * .8 + i * .14) % 1, kx = 42 + i * 46; x = mix(180, kx, k); y = mix(134, 204, k); o = group; c.setAttribute('fill', '#8C52FF'); }
      c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('opacity', o.toFixed(3));
    });
    S.sparks.forEach((c, i) => {
      const a = Math.PI * (.82 + i / 9 * 1.36), k = p(t, 10.5, 11.5);   /* over the head, not over the name */
      c.setAttribute('cx', 215 + Math.cos(a) * (34 + k * 42)); c.setAttribute('cy', 140 + Math.sin(a) * (34 + k * 42));
      c.setAttribute('opacity', (p(t, 10.5, 10.8) * (1 - p(t, 11.3, 11.7))).toFixed(3));
    });
  }

  let raf = 0, io = null;
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (io) io.disconnect(); io = null; }
  function start() {
    stop();
    const box = document.querySelector('.ha'); if (!box) return;
    const svg = box.querySelector('svg'), caps = box.querySelectorAll('.ha-cap');
    const S = build(svg, { child: box.dataset.child, parent: box.dataset.parent, mentor: box.dataset.mentor });
    const show = t => {
      paint(S, t);
      let at = 0; CUTS.forEach((c, i) => { if (t >= c) at = i; });
      caps.forEach((c, i) => c.classList.toggle('on', i === at));
    };
    api.seek = t => { stop(); show(t); };
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { show(11.2); return; }
    let t = 0, last = null, seen = true;
    const frame = now => {
      if (!box.isConnected) return stop();
      if (last != null && seen) t = (t + Math.min(.1, (now - last) / 1000)) % DUR;
      last = now;
      if (seen) show(t);
      raf = requestAnimationFrame(frame);
    };
    if ('IntersectionObserver' in window) { io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; }); io.observe(box); }
    show(0); raf = requestAnimationFrame(frame);
  }
  const api = { start, stop, seek: () => {}, DUR };
  window.CHHA = api;
})();
