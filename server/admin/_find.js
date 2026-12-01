/* How every admin list reads its filters: one search box, a date range, and how many rows a page.
   Nothing here touches the database; it only turns query strings into safe PostgREST filters. */
const SIZES = [10, 50, 100, 500, 1000, 2000];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const num = (v, d, lo, hi) => { const n = parseInt(v, 10); return isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
/* an unknown size falls back to 10, so a hand-made URL cannot ask for an unbounded page */
const size = v => { const n = parseInt(v, 10); return SIZES.includes(n) ? n : 10; };
const page = v => num(v, 1, 1, 100000);
/* a typed search keeps letters, marks, numbers and @ . _ + - only: no comma, quote or bracket can reach
   PostgREST, where a comma would otherwise end one condition and start another.
   \p{M} is there because a Bangla vowel sign is a mark, not a letter: without it "রহিম" became "রহম". */
const term = v => String(v == null ? '' : v).replace(/[^\p{L}\p{M}\p{N}@._+ -]/gu, '').trim().slice(0, 80);
const day = v => (DATE.test(String(v == null ? '' : v)) ? String(v) : '');
/* created_at is a moment, not a day: "to" has to cover that whole day in Dhaka time (UTC+6) */
const range = (q, col) => {
  const f = day(q && q.from), t = day(q && q.to);
  return (f ? '&' + col + '=gte.' + f + 'T00:00:00%2B06:00' : '') + (t ? '&' + col + '=lte.' + t + 'T23:59:59%2B06:00' : '');
};
/* text columns only: a uuid column cannot be matched with ilike, so an id is matched whole (see idEq) */
const ilike = (cols, v) => (v ? '&or=(' + encodeURIComponent(cols.map(c => c + '.ilike.*' + v + '*').join(',')) + ')' : '');
const isUuid = v => UUID.test(String(v || '').trim());
/* a short account id as the panel shows it: 20001, or #20001. It never starts with 0 and is at most
   9 digits, so a phone number (01711111111, or 8801711111111) is never mistaken for one. */
const SHORT = /^#?[1-9]\d{3,8}$/;
const isShort = v => SHORT.test(String(v || '').trim());
const shortOf = v => String(v || '').trim().replace(/^#/, '');
const idEq = (col, v) => (isUuid(v) ? '&' + col + '=eq.' + encodeURIComponent(String(v).trim()) : '');
module.exports = { SIZES, size, page, term, day, range, ilike, isUuid, idEq, isShort, shortOf, num };
