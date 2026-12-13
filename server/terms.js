/* Payment terms: how one payment for a mentor's course is split between the mentor and the platform.

   Order of rules, the same one the admin panel states:
     1. a company share % set for this mentor alone (Mentors CRM > View)      -> that % of every payment
     2. the payment term of the mentor's group (Mentors CRM > Groups & payment terms), from the group's start date on
     3. the company share % saved in admin Settings, or the built-in default

   A group's term (kind):
     pct   platform keeps pct % of every payment
     tier  platform keeps `first` % on the mentor's first course, `next` % on the later ones
     amt   platform keeps a fixed amount per payment (never more than the payment)
     tfix  the mentor gets a fixed amount per payment (never more than the payment), the platform the rest
     stu   by student: every payment for the FIRST course a student bought from this mentor gives the mentor one share
           (a % or a fixed amount); a payment for any other course of this mentor by that student gives another share.
           The platform gets the rest.

   `from` (YYYY-MM-DD, Dhaka day, optional) is the day a group's term starts: a payment made before it is split by rule 3.
   Everything here is pure arithmetic on what it is given, so the mentor's page, the admin pages and the payout lock
   (all through server/teacher.js myStats) can never disagree. */
const pctOk = v => v != null && isFinite(+v) && +v >= 0 && +v <= 100;
const amtOk = v => v != null && isFinite(+v) && +v >= 0;

/* the group this mentor is in (one at most; the first match wins), or null */
const groupOf = (groups, tid) => (Array.isArray(groups) ? groups : []).map(g => g && g.data ? g.data : g).find(g => g && Array.isArray(g.members) && g.members.includes(tid)) || null;

/* is this term complete enough to use? an unfinished record must never zero a mentor's earnings */
const usable = g => !!g && (
  (g.kind === 'pct' && pctOk(g.pct)) || (g.kind === 'tier' && pctOk(g.first) && pctOk(g.next)) || (g.kind === 'amt' && amtOk(g.amt)) || (g.kind === 'tfix' && amtOk(g.tfix)) ||
  (g.kind === 'stu' && ['pct', 'amt'].includes(g.fMode) && ['pct', 'amt'].includes(g.nMode) && (g.fMode === 'pct' ? pctOk(g.fVal) : amtOk(g.fVal)) && (g.nMode === 'pct' ? pctOk(g.nVal) : amtOk(g.nVal))));

/* a section belongs to its course: both count as the same course */
const baseOf = (courses, cid) => { const c = (courses || []).find(x => x.id === cid); return (c && c.data && c.data.parent) || cid; };
/* the mentor's first course: the one created first (courses arrive newest first) */
const firstCourse = courses => { const l = (courses || []).filter(c => c && !(c.data && c.data.parent)); return l.length ? l[l.length - 1].id : null; };

/* payments: [{ cid, amount, user, at }]  (at: ISO time or YYYY-MM-DD)   ->   same list with .fee (platform) and .rule
   own: the mentor's own company share % or null; base: the Settings/default company share %. */
const split = ({ payments, courses, group, own, base }) => {
  const g = usable(group) ? group : null, day = p => String(p.at || '').length > 10 ? new Date(Date.parse(p.at) + 6 * 3600000).toISOString().slice(0, 10) : String(p.at || '').slice(0, 10);
  const first1 = g && g.kind === 'tier' ? firstCourse(courses) : null;
  /* by student: the course of their earliest payment to this mentor, over the whole history (also before the start date) */
  const firstOf = {};
  if (g && g.kind === 'stu') payments.slice().sort((a, b) => String(a.at || '').localeCompare(String(b.at || ''))).forEach(p => { if (p.user && !(p.user in firstOf)) firstOf[p.user] = baseOf(courses, p.cid); });
  return payments.map(p => {
    const a = Number(p.amount) || 0; let fee, rule;
    if (pctOk(own)) { fee = a * +own / 100; rule = 'own'; }
    else if (g && (!g.from || day(p) >= g.from)) {
      rule = g.kind;
      if (g.kind === 'pct') fee = a * g.pct / 100;
      else if (g.kind === 'tier') fee = a * (baseOf(courses, p.cid) === first1 ? g.first : g.next) / 100;
      else if (g.kind === 'amt') fee = Math.min(a, +g.amt);
      else if (g.kind === 'tfix') fee = a - Math.min(a, +g.tfix);
      else { const isFirst = !p.user || firstOf[p.user] === baseOf(courses, p.cid), mode = isFirst ? g.fMode : g.nMode, val = +(isFirst ? g.fVal : g.nVal);
        fee = a - (mode === 'pct' ? a * val / 100 : Math.min(a, val)); rule = isFirst ? 'stu-first' : 'stu-next'; }
    } else { fee = a * base / 100; rule = 'base'; }
    return Object.assign({}, p, { fee: Math.max(0, Math.min(a, fee)), rule });
  });
};

/* one English line describing a term, for the mentor's own page */
const tk = n => 'BDT ' + Number(n || 0).toLocaleString('en-US');
const describe = g => !usable(g) ? '' :
  g.kind === 'pct' ? `The platform keeps ${g.pct}% of every payment; you keep ${100 - g.pct}%.` :
  g.kind === 'tier' ? `On your first course the platform keeps ${g.first}%; on your later courses ${g.next}%.` :
  g.kind === 'amt' ? `The platform keeps a fixed ${tk(g.amt)} from every payment; the rest is yours.` :
  g.kind === 'tfix' ? `You get a fixed ${tk(g.tfix)} from every payment; the rest goes to the platform.` :
  `For the first course a student buys from you, you get ${g.fMode === 'pct' ? g.fVal + '%' : 'a fixed ' + tk(g.fVal)} of each payment. When the same student pays for another of your courses, you get ${g.nMode === 'pct' ? g.nVal + '%' : 'a fixed ' + tk(g.nVal)} of each payment. The platform gets the rest.`;

module.exports = { split, groupOf, usable, describe, baseOf, firstCourse };
