/* A webinar's custom questions (owner, 29 Dec 2026).
   The mentor who creates a webinar may add up to ten questions of his own; whoever registers answers them with the form.

   A question:  { id 'q' + 6 hex, text, type, required, options? }
   Answer types:
     short    a short text, up to 20 words
     long     a long text, up to 100 words
     number   a number (at most 7 digits before the point, so it can never be a phone number)
     scale5   a whole number 1 to 5
     scale10  a whole number 1 to 10
     choice   one of the mentor's own options (2 to 10 of them)
     multi    any of the mentor's own options
     yesno    'yes' or 'no'

   Privacy: the host mentor sees the answers next to the NAMES, and never a phone number or an e-mail address. So a written
   answer that carries a phone number or an e-mail address is refused, and the form says that these may not be asked for.
   Answers are kept on the registration: { <question id>: value }. */
const crypto = require('crypto');
const TYPES = ['short', 'long', 'number', 'scale5', 'scale10', 'choice', 'multi', 'yesno'];
const MAX_Q = 10, MAX_OPT = 10, WORDS = { short: 20, long: 100 }, CHARS = { short: 200, long: 1000 };
const fail = (code, extra) => Object.assign(new Error(code), { status: 400, code, extra });
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[ \t]+/g, ' ').trim().slice(0, n);
/* Bangla digits read as digits */
const ascii = s => String(s).replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
const words = s => (String(s).trim() ? String(s).trim().split(/\s+/).length : 0);
/* does this text carry a phone number or an e-mail address? */
const contact = s => { const t = ascii(s); return /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(t) || /\d{9,}/.test(t.replace(/[\s\-.()+]/g, '')); };

/* the mentor's (or the admin's) list of questions, checked. Returns [] when there are none. */
function clean(raw) {
  if (raw === undefined || raw === null || raw === '') return [];
  if (!Array.isArray(raw) || raw.length > MAX_Q) throw fail('BAD_QUESTIONS', { why: 'count' });
  const seen = new Set();
  return raw.map((q, at) => {
    if (!q || typeof q !== 'object') throw fail('BAD_QUESTIONS', { at, why: 'text' });
    const text = str(q.text, 200), type = String(q.type || '');
    if (text.length < 5) throw fail('BAD_QUESTIONS', { at, why: 'text' });
    if (!TYPES.includes(type)) throw fail('BAD_QUESTIONS', { at, why: 'type' });
    let id = /^q[0-9a-f]{6}$/.test(String(q.id || '')) && !seen.has(q.id) ? q.id : '';
    while (!id || seen.has(id)) id = 'q' + crypto.randomBytes(3).toString('hex');
    seen.add(id);
    const out = { id, text, type, required: q.required === true };
    if (type === 'choice' || type === 'multi') {
      const opts = []; (Array.isArray(q.options) ? q.options : []).forEach(o => { const v = str(o, 60); if (v && !opts.includes(v)) opts.push(v); });
      if (opts.length < 2 || opts.length > MAX_OPT) throw fail('BAD_QUESTIONS', { at, why: 'options' });
      out.options = opts;
    }
    return out;
  });
}

/* one person's answers, checked against the questions. Returns { <id>: value } with only the questions that were answered. */
function answers(questions, raw) {
  const qs = Array.isArray(questions) ? questions : [], src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}, out = {};
  qs.forEach(q => {
    const bad = why => fail('BAD_ANSWER', { q: q.id, why });
    let v = src[q.id];
    const empty = v === undefined || v === null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
    if (empty) { if (q.required) throw bad('required'); return; }
    if (q.type === 'short' || q.type === 'long') {
      if (typeof v !== 'string') throw bad('text');
      v = String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
      if (words(v) > WORDS[q.type] || v.length > CHARS[q.type]) throw bad('words');
      if (contact(v)) throw bad('contact');
      out[q.id] = v;
    } else if (q.type === 'number') {
      const t = ascii(String(v)).replace(/,/g, '').trim();
      if (!/^-?\d{1,7}(\.\d{1,2})?$/.test(t)) throw bad('number');
      out[q.id] = Number(t);
    } else if (q.type === 'scale5' || q.type === 'scale10') {
      const n = Number(ascii(String(v)).trim()), top = q.type === 'scale5' ? 5 : 10;
      if (!Number.isInteger(n) || n < 1 || n > top) throw bad('scale');
      out[q.id] = n;
    } else if (q.type === 'choice') {
      if (typeof v !== 'string' || !(q.options || []).includes(v)) throw bad('option');
      out[q.id] = v;
    } else if (q.type === 'multi') {
      const list = Array.isArray(v) ? v : [v];
      if (list.some(x => typeof x !== 'string' || !(q.options || []).includes(x))) throw bad('option');
      out[q.id] = (q.options || []).filter(o => list.includes(o));   /* in the mentor's order, each once */
    } else if (q.type === 'yesno') {
      if (v !== 'yes' && v !== 'no') throw bad('option');
      out[q.id] = v;
    }
  });
  return out;
}

/* the saved answers as plain words, one per question and in the questions' order ('' = not answered) */
const show = (questions, saved) => (Array.isArray(questions) ? questions : []).map(q => {
  const v = saved && typeof saved === 'object' ? saved[q.id] : undefined;
  if (v === undefined || v === null || v === '') return '';
  if (Array.isArray(v)) return v.join(', ');
  if (q.type === 'yesno') return v === 'yes' ? 'Yes' : v === 'no' ? 'No' : '';
  return String(v);
});
/* what the pages need of the questions (nothing is private in them) */
const pub = questions => (Array.isArray(questions) ? questions : []).map(q => Object.assign({ id: q.id, text: q.text, type: q.type, required: q.required === true }, q.options ? { options: q.options.slice() } : {}));

module.exports = { TYPES, MAX_Q, MAX_OPT, WORDS, clean, answers, show, pub, contact, words };
