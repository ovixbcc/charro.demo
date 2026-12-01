/* fetch with a deadline.

   Every call this site makes to Supabase, to the EPS gateway or to Zoom used plain fetch with no time
   limit. When one of those stops answering, the serverless function waits with it until Vercel kills the
   whole request, and the student sees a spinner that never resolves — with no idea whether their payment
   went through. A call that has not answered in time is treated as a failure instead, which every caller
   here already knows how to report.

   Node's fetch honours AbortSignal, so one wrapper covers all of them. */
const DEFAULT_MS = 10000;        /* a database or gateway that needs longer than this is not going to answer */

const timedFetch = (url, opts, ms) => {
  const ac = new AbortController();
  const limit = Math.max(1000, Number(ms) || Number(process.env.FETCH_TIMEOUT_MS) || DEFAULT_MS);
  const timer = setTimeout(() => ac.abort(), limit);
  const o = Object.assign({}, opts || {});
  if (!o.signal) o.signal = ac.signal;
  return fetch(url, o).finally(() => clearTimeout(timer));
};

/* true when the error is this wrapper's deadline rather than the far end refusing */
const isTimeout = e => !!e && (e.name === 'AbortError' || e.name === 'TimeoutError' || /abort/i.test(String(e.message || '')));

module.exports = { timedFetch, isTimeout, DEFAULT_MS };
