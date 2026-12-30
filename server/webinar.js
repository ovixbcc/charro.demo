/* Webinars (owner, 21 Dec 2026): free live sessions that any mentor can host. Anyone can register with a Google login.

     - An ADMIN creates the webinar card: title, short description, date and time (Dhaka), length, the host mentor, and the
       Google Meet or Zoom link. Mentors do not create webinars themselves.
     - A visitor logs in with Google and registers with a phone number and a district of Bangladesh. The name comes from the
       Google account and can be corrected on the form; the picture is the Google picture.
     - The join link is never public. Before the start (settings per webinar: `mailMin` minutes, 60 by default) every registered
       person gets one e-mail with the link; someone who registers after that gets the link straight away. From that moment the
       registered person also sees the link on the webinar page.
     - The host mentor sees how many registered and their NAMES only: never a phone number, an e-mail or a location.
       The admin sees everything.

   admin_records collection 'webinars', id 'wb_' + 10 hex:
     { id, title, desc, date 'YYYY-MM-DD', time 'HH:MM' (Asia/Dhaka), dur (minutes), mentor (the host's account id), mentorName,
       link, video (an optional YouTube link shown on the webinar's page), mailMin, status 'pending' | 'rejected' | 'open' | 'closed' (no new registrations) | 'cancelled', reason, thumbV,
       hostMailed, created, by, byMentor, deleted }
   admin_records collection 'webinar_thumbs', id = the webinar id: { id, thumb }   the cover picture (a small JPEG / PNG / WebP kept
       as text), apart from the card so that the lists stay small. It is served as a real picture at /webinar-img/<id>.

   Added 23 Dec 2026 (owner):
     - every webinar has a THUMBNAIL and its own page, /webinar/<name>-<id>, which carries the registration form. The page is made
       on the server for search engines and for link previews (title, description, the thumbnail as the preview picture, Event data).
     - a MENTOR can create a webinar too. It waits ('pending') until an admin approves it; only then is it public ('open').
       An admin can reject it with a reason; the mentor can correct it and send it again. After approval only an admin changes it.
   admin_records collection 'webinar_regs', id = <webinar id> + '_' + <account id>:
     { id, wid, uid, name, email, phone, district, avatar, at, mailed (when the link was e-mailed, '' = not yet), answers }

   Added 29 Dec 2026 (owner): CUSTOM QUESTIONS. The mentor who creates a webinar may add up to ten questions of his own
     (server/webquestions.js has the answer types). They are on the card as `questions`, shown on the webinar's page to everyone,
     and answered with the registration form (so only after the Google login). After approval the mentor cannot change them;
     an admin can. The host mentor sees each person's NAME and ANSWERS: still never a phone number or an e-mail address.

   Added 29 Dec 2026 (owner): a webinar STAYS on the website after its date. Registration closes by itself when the webinar
     starts: the form is accepted until the start time, and from then on the page and the card say "Not accepting any responses".
     The public list therefore also carries the finished webinars (`past`, the newest first, 30 at most).
     Someone who registered before may still correct their details until the webinar ends, as before. */
const crypto = require('crypto');
const SB = require('../api/_sb');
const VID = require('./video');
const WQ = require('./webquestions');
const enc = encodeURIComponent;
const COL = 'webinars', REG = 'webinar_regs', THUMB = 'webinar_thumbs';
const PIC = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/;
const PUBLIC = ['open', 'closed'];   /* the states in which a webinar is on the website */
const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/;
/* the phone / WhatsApp box of a registration may be left empty; a number from outside Bangladesh is written with + and the country code */
const phoneOk = p => !p || PHONE.test(p) || /^\+(?!880)[1-9]\d{7,14}$/.test(p);
const LINK = /^https:\/\/(meet\.google\.com|(?:[a-z0-9-]+\.)?zoom\.us)\/[^\s<>"']{3,400}$/i;

const fail = (status, code, extra) => Object.assign(new Error(code), { status, code, extra });
const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);
const digits = v => String(v == null ? '' : v).replace(/[\s-]/g, '');
const mail = async (kind, d) => { try { return await require('./mail').webinarMail(kind, d); } catch (e) { return false; } };

const keyOf = (c, id) => 'admin_records?collection=eq.' + c + '&id=eq.' + enc(id);
const getRow = async (c, id) => {
  const r = await SB.rest(keyOf(c, id) + '&deleted_at=is.null&select=data,version&limit=1');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r[0] ? r[0].data || {} : null;
};
const putRow = async (c, id, data, by) => {
  for (let i = 0; i < 2; i++) {
    const cur = await SB.rest(keyOf(c, id) + '&select=version&limit=1');
    if (cur === null) throw fail(503, 'DB_ERROR');
    const stamp = by ? { updated_by: by, updated_at: new Date().toISOString() } : { updated_at: new Date().toISOString() };
    const w = cur.length
      ? await SB.write('PATCH', keyOf(c, id) + '&version=eq.' + cur[0].version + '&select=version', Object.assign({ data, deleted_at: null, version: cur[0].version + 1 }, stamp))
      : await SB.write('POST', 'admin_records?select=version', Object.assign({ collection: c, id, data }, stamp));
    if (w.ok && (cur.length ? w.rows.length : true)) return true;
    if (!w.ok && w.status !== 409) throw fail(503, 'DB_ERROR');
  }
  throw fail(409, 'CONFLICT');
};
const listOf = async (c, filter) => {
  const r = await SB.rest('admin_records?collection=eq.' + c + '&deleted_at=is.null' + (filter || '') + '&select=id,data&limit=5000');
  if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => x.data || {});
};

/* the start and the end of a webinar as moments in time; the card's date and time are Dhaka time (UTC+6, no summer time) */
const startOf = w => Date.parse(w.date + 'T' + w.time + ':00+06:00');
const endOf = w => startOf(w) + (Number(w.dur) || 60) * 60000;
const mailFrom = w => startOf(w) - (Number(w.mailMin) || 60) * 60000;
const over = (w, now) => endOf(w) <= (now || Date.now());
/* is the link out yet? (the e-mail has gone, and a registered person may see it on the page) */
/* where people join: the card's own Google Meet / Zoom link when it has one; otherwise, when the admin's "Class video"
   setting puts webinars in the site's classroom, this webinar's own classroom page (server/video.js, server/classroom.js) */
const joinOf = (w, pol) => (w && w.link) || (w && VID.webinarMode(pol) === 'room' ? VID.webinarRoom(w.id) : '');
/* A person who registered without logging in cannot log in to the classroom: their joining link carries a personal key.
   The key is signed with the server's own secret, so it cannot be guessed or made up. */
const secret = () => String(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || '').trim();
const sigOf = rowId => secret() ? crypto.createHmac('sha256', crypto.createHash('sha256').update('chaatro-webguest|' + secret()).digest()).update(rowId).digest('hex').slice(0, 32) : '';
const guestKey = r => r.id.slice(String(r.wid).length + 1) + '.' + sigOf(r.id);
const joinFor = (w, r, pol) => { const j = joinOf(w, pol); return j && !w.link && sigOf(r.id) ? j + '&k=' + guestKey(r) : j; };
const zoomRoom = (w, pol) => !w.link && VID.webinarChoice(pol) === 'zoom';
const linkOut = (w, now, pol) => PUBLIC.includes(w.status) && !!joinOf(w, pol) && (now || Date.now()) >= mailFrom(w) && !over(w, now);
const live = w => w && !w.deleted;

const all = async () => (await listOf(COL)).filter(live).sort((a, b) => startOf(a) - startOf(b));
const counts = async () => { const m = {}; (await listOf(REG)).forEach(r => { m[r.wid] = (m[r.wid] || 0) + 1; }); return m; };

/* what anyone may see of a webinar: never the link, never who registered */
/* the address of a webinar's own page: /webinar/<words of the title>-<the id without its prefix>. The id is what counts. */
const slug = t => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
const pathOf = w => '/webinar/' + [slug(w.title), String(w.id).replace(/^wb_/, '')].filter(Boolean).join('-');
const idFrom = param => { const m = /(?:^|-)([0-9a-f]{10})$/.exec(String(param || '')); return m ? 'wb_' + m[1] : ''; };
const picHash = v => { let h = 5381; for (let i = 0; i < v.length; i++) h = ((h << 5) + h + v.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const thumbOf = w => (w.thumbV ? '/webinar-img/' + String(w.id).replace(/^wb_/, '') + '?v=' + w.thumbV : '');
const pub = (w, n, now) => ({ path: pathOf(w), thumb: thumbOf(w), id: w.id, title: w.title, desc: w.desc || '', date: w.date, time: w.time, dur: w.dur, mentorName: w.mentorName || '', mentor: w.mentor || '',
  status: w.status, video: ytIdOf(w.video), accepting: w.status === 'open' && (now || Date.now()) < startOf(w), questions: WQ.pub(w.questions), regs: n || 0, start: new Date(startOf(w)).toISOString(), state: (now || Date.now()) >= startOf(w) ? 'live' : 'upcoming' });

/* the public list: webinars that are not over yet and not cancelled, the nearest first; and, apart from them, the finished
   ones (the newest first), which stay on the website and take no more registrations */
const PAST_MAX = 30;
const publicList = async () => {
  const now = Date.now(), shown = (await all()).filter(w => PUBLIC.includes(w.status));
  const ws = shown.filter(w => !over(w, now)), old = shown.filter(w => over(w, now)).sort((a, b) => startOf(b) - startOf(a)).slice(0, PAST_MAX);
  if (!ws.length && !old.length) return { webinars: [], past: [] };
  const c = await counts();
  return { webinars: ws.map(w => pub(w, c[w.id], now)), past: old.map(w => Object.assign(pub(w, c[w.id], now), { over: true })) };
};

/* the host's picture and institutions (both of the application), the same public facts the mentor's card shows.
   A failed lookup only leaves them out: the webinar page must still open. */
const hostFacts = async id => {
  try {
    const t = id ? (await require('./catalog').publicTeachers([id], []))[id] : null;
    return { mentorPhoto: (t && t.photo) || '', mentorInsts: t ? [t.inst.en, t.inst2.en].filter(Boolean) : [] };
  } catch (e) { return { mentorPhoto: '', mentorInsts: [] }; }
};

/* one webinar's public card for its own page. A finished or cancelled one still answers (the shared link must not break);
   one that is waiting for approval, was rejected or was deleted does not exist for the public. */
const publicOne = async param => {
  const id = idFrom(param); if (!id) return null;
  const w = await getRow(COL, id); if (!live(w) || !(PUBLIC.includes(w.status) || w.status === 'cancelled')) return null;
  const n = (await listOf(REG, '&data->>wid=eq.' + enc(id))).length, now = Date.now();
  return Object.assign(pub(w, n, now), { over: over(w, now), end: new Date(endOf(w)).toISOString() }, await hostFacts(w.mentor));
};
/* the cover picture itself: { mime, buf, v } or null */
const thumbFile = async param => {
  const id = idFrom(param); if (!id) return null;
  const w = await getRow(COL, id); if (!live(w) || !w.thumbV) return null;
  const t = await getRow(THUMB, id), m = t && PIC.exec(String(t.thumb || '')); if (!m) return null;
  return { mime: m[1], buf: Buffer.from(m[2], 'base64'), v: w.thumbV };
};

/* this account's registrations: { <webinar id>: { name, phone, district, at, link } }. The link is there only once it is out. */
const mine = async uid => {
  const regs = await listOf(REG, '&data->>uid=eq.' + enc(uid)); if (!regs.length) return {};
  const ws = await all(), now = Date.now(), out = {}, pol = await VID.settings();
  regs.forEach(r => { const w = ws.find(x => x.id === r.wid); if (!w) return;
    out[r.wid] = { name: r.name, email: r.email || '', phone: r.phone, district: r.district, answers: r.answers || {}, at: r.at, link: linkOut(w, now, pol) ? joinOf(w, pol) : '' }; });
  return out;
};

/* register (or correct an earlier registration). user = { id, email, name, avatar } from the verified login. */
const register = async (user, wid, d) => {
  const w = await getRow(COL, String(wid || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  const now = Date.now();
  if (w.status === 'pending' || w.status === 'rejected') throw fail(404, 'NOT_FOUND');
  if (w.status === 'cancelled') throw fail(409, 'CANCELLED');
  if (over(w, now)) throw fail(409, 'OVER');
  const id = w.id + '_' + user.id, old = await getRow(REG, id);
  if (!old && w.status !== 'open') throw fail(409, 'CLOSED');
  if (!old && now >= startOf(w)) throw fail(409, 'STARTED');   /* the form is accepted until the webinar starts */
  const name = str(d && d.name, 80) || str(user.name, 80), phone = digits(d && d.phone), district = str(d && d.district, 80).replace(/^[=+\-@\s]+/, '');   /* "Location" on the form: free text */
  if (name.length < 2) throw fail(400, 'BAD_NAME');
  /* the address typed on the form; the account's own when none is sent */
  const email = (str(d && d.email, 200) || str(user.email, 200)).toLowerCase();
  if (!EMAIL.test(email)) throw fail(400, 'BAD_EMAIL');
  if (!phoneOk(phone)) throw fail(400, 'BAD_PHONE');
  const answers = WQ.answers(w.questions, d && d.answers);   /* the mentor's own questions; throws BAD_ANSWER with the question */
  const pol = await VID.settings(), out = linkOut(w, now, pol), join = joinOf(w, pol);
  const moved = !!old && String(old.email || '').toLowerCase() !== email;   /* a corrected address gets the mail again */
  const row = Object.assign({}, old || {}, { id, wid: w.id, uid: user.id, name, email, phone, district, answers, avatar: str(user.avatar, 500), at: old ? old.at : new Date(now).toISOString() });
  if (!old || moved) row.mailed = '';
  await putRow(REG, id, row);
  /* the same person registered earlier without logging in: that entry gives way to this one, so nobody is counted twice */
  const mineMail = String(user.email || '').toLowerCase();   /* only the account's verified address: a typed one must not remove another person */
  if (mineMail) for (const g of (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).filter(x => x.guest && x.id !== id && String(x.email || '').toLowerCase() === mineMail)) await SB.patchRows(keyOf(REG, g.id), { deleted_at: new Date(now).toISOString() });
  if (!old || moved) {
    /* registered after the link went out: it comes with the confirmation, and the reminder run has nothing left to do for this person */
    const sent = await mail(out ? 'registeredLink' : 'registered', Object.assign({ name, email, id }, cardOf(w), out ? { link: joinFor(w, row, pol), zoom: zoomRoom(w, pol) } : {}, moved ? { round: 'e' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 10) } : {}));
    if (out && sent) { row.mailed = new Date().toISOString(); try { await putRow(REG, id, row); } catch (e) { /* the reminder run would send it once more at worst */ } }
  }
  return { name, email, phone, district, answers, at: row.at, link: out ? join : '', fresh: !old };
};
const EMAIL = /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[a-z]{2,}$/i;
const GUEST_PHONE_MAX = 3, GUEST_BURST = 60;
/* register WITHOUT logging in: name and e-mail; phone and location may be left empty. One entry per e-mail address for a webinar. A repeat changes
   nothing (so nobody can overwrite another person's entry by typing their address) and gets the same answer as a first try
   (so the form does not tell who is registered). */
const registerGuest = async d => {
  const w = await getRow(COL, String((d && d.wid) || '')); if (!live(w) || w.status === 'pending' || w.status === 'rejected') throw fail(404, 'NOT_FOUND');
  const now = Date.now();
  if (w.status === 'cancelled') throw fail(409, 'CANCELLED');
  if (over(w, now)) throw fail(409, 'OVER');
  if (w.status !== 'open') throw fail(409, 'CLOSED');
  if (now >= startOf(w)) throw fail(409, 'STARTED');
  const email = str(d.email, 200).toLowerCase(), name = str(d.name, 80), phone = digits(d.phone), district = str(d.district, 80).replace(/^[=+\-@\s]+/, '');
  if (name.length < 2 || /:\/\/|www\.|@|[<>]/i.test(name)) throw fail(400, 'BAD_NAME');
  if (!EMAIL.test(email)) throw fail(400, 'BAD_EMAIL');
  if (!phoneOk(phone)) throw fail(400, 'BAD_PHONE');
  const answers = WQ.answers(w.questions, d.answers);
  const regs = await listOf(REG, '&data->>wid=eq.' + enc(w.id));
  if (regs.some(r => String(r.email || '').toLowerCase() === email)) return { email };
  const guests = regs.filter(r => r.guest);
  if (phone && guests.filter(r => r.phone === phone).length >= GUEST_PHONE_MAX) throw fail(429, 'TOO_MANY');
  if (guests.filter(r => now - Date.parse(r.at) < 600000).length >= GUEST_BURST) throw fail(429, 'BUSY');
  const id = w.id + '_g' + crypto.createHash('sha256').update(email).digest('hex').slice(0, 24);
  const row = { id, wid: w.id, uid: '', guest: true, name, email, phone, district, answers, avatar: '', at: new Date(now).toISOString(), mailed: '' };
  await putRow(REG, id, row);
  const pol = await VID.settings(), out = linkOut(w, now, pol);
  const sent = await mail(out ? 'registeredLink' : 'registered', Object.assign({ name, email, id, guest: true }, cardOf(w), out ? { link: joinFor(w, row, pol), zoom: zoomRoom(w, pol) } : {}));
  if (out && sent) { row.mailed = new Date().toISOString(); try { await putRow(REG, id, row); } catch (e) { /* the reminder run would send it once more at worst */ } }
  return { email };
};
const cardOf = w => ({ path: pathOf(w), title: w.title, date: w.date, time: w.time, dur: w.dur, mentorName: w.mentorName || '', mailMin: Number(w.mailMin) || 60 });

/* send the link to everyone of one webinar who has not had it yet. Stops when the time budget is used; the rest goes in the next run. */
async function sendLinks(w, budgetMs, pol) {
  const p = pol || await VID.settings(), until = Date.now() + (budgetMs || 7000), join = joinOf(w, p);
  if (!join) return { sent: 0, failed: 0, left: 0 };   /* no link on the card and no classroom: nothing to send yet */
  const regs = (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).filter(r => !r.mailed && r.email);
  let sent = 0, failed = 0, i = 0;
  if (w.mentor && !w.hostMailed) {
    const h = await SB.rest('profiles?id=eq.' + enc(w.mentor) + '&select=email,full_name&limit=1');
    const em = h && h[0] && h[0].email;
    if (em && await mail('host', Object.assign({ name: (h[0].full_name || w.mentorName), email: em, id: w.id, link: join, zoom: zoomRoom(w, p), regs: regs.length, round: Number(w.round) || 0 }, cardOf(w)))) {
      const cur = await getRow(COL, w.id); if (cur) { cur.hostMailed = new Date().toISOString(); await putRow(COL, w.id, cur); }
    }
  }
  while (i < regs.length && Date.now() < until) {
    const part = regs.slice(i, i + 4); i += part.length;
    await Promise.all(part.map(async r => {
      const ok = await mail('link', Object.assign({ name: r.name, email: r.email, id: r.id, link: joinFor(w, r, p), guest: !!r.guest, zoom: zoomRoom(w, p), round: Number(r.round) || 0 }, cardOf(w)));
      if (!ok) { failed++; return; }
      r.mailed = new Date().toISOString(); sent++;
      try { await putRow(REG, r.id, r); } catch (e) { /* the mail's own key stops a second copy */ }
    }));
  }
  return { sent, failed, left: regs.length - sent };
}
/* the reminder run (called every few minutes with the intro-class reminders): every webinar whose link is due and that is not over */
const tick = async () => {
  const now = Date.now(), pol = await VID.settings(), due = (await all()).filter(w => linkOut(w, now, pol));
  let sent = 0, left = 0;
  for (const w of due) { const r = await sendLinks(w, 6000, pol); sent += r.sent; left += r.left; }
  return { webinars: due.length, webinarMails: sent, webinarLeft: left };
};

/* ---------- the host mentor ---------- */
/* the mentor's own webinars with the NAMES of the people who registered and their ANSWERS to the mentor's own questions:
   no phone, no e-mail, no district, no picture address */
const hostList = async uid => {
  const ws = (await all()).filter(w => w.mentor === uid); if (!ws.length) return { webinars: [] };
  const regs = await listOf(REG), now = Date.now(), pol = await VID.settings();
  return { room: VID.webinarMode(pol) === 'room', zoom: VID.webinarChoice(pol) === 'zoom', webinars: ws.sort((a, b) => startOf(b) - startOf(a)).map(w => {
    const mine = regs.filter(r => r.wid === w.id).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    return Object.assign(pub(w, mine.length, now), { over: over(w, now), link: w.link || '', videoUrl: w.video || '', join: joinOf(w, pol), reason: w.reason || '', mailMin: Number(w.mailMin) || 60, names: mine.map(r => r.name), people: mine.map(r => ({ name: r.name, answers: WQ.show(w.questions, r.answers) })) }); }) };
};

/* ---------- the admin ---------- */
const adminView = (w, n, now, pol) => Object.assign(pub(w, n, now), { reason: w.reason || '', byMentor: w.byMentor === true, link: w.link || '', videoUrl: w.video || '', join: joinOf(w, pol), mailMin: Number(w.mailMin) || 60, over: over(w, now), linkOut: linkOut(w, now, pol), hostMailed: w.hostMailed || '', created: w.created || '' });
const mentors = async () => {
  const r = await SB.rest('profiles?role=eq.teacher&select=id,full_name&limit=2000'); if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => ({ id: x.id, name: x.full_name || '' })).filter(x => x.name).sort((a, b) => a.name.localeCompare(b.name));
};
const adminList = async () => {
  const [ws, c, ms, pol] = await Promise.all([all(), counts(), mentors(), VID.settings()]), now = Date.now();
  const regs = await listOf(REG), mailed = {}; regs.forEach(r => { if (r.mailed) mailed[r.wid] = (mailed[r.wid] || 0) + 1; });
  return { rows: ws.sort((a, b) => startOf(b) - startOf(a)).map(w => Object.assign(adminView(w, c[w.id], now, pol), { mailed: mailed[w.id] || 0 })), mentors: ms, room: VID.webinarMode(pol) === 'room', zoom: VID.webinarChoice(pol) === 'zoom' };
};
/* everyone registered for one webinar, with everything */
const adminRegs = async wid => {
  const w = await getRow(COL, String(wid || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  const regs = (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return { id: w.id, title: w.title, questions: WQ.pub(w.questions), regs: regs.map(r => ({ uid: r.uid, guest: !!r.guest, name: r.name, email: r.email, phone: r.phone, district: r.district, avatar: r.avatar || '', at: r.at, mailed: r.mailed || '', answers: WQ.show(w.questions, r.answers) })) };
};
/* the id inside a YouTube link ('' = not a YouTube video link). The public page gets the id only. */
const ytIdOf = u => { const m = String(u || '').trim().match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/); return m ? m[1] : ''; };
/* the fields of a card, checked. `old` = the card being changed (null for a new one). */
function fields(d, old, room) {
  const title = str(d.title, 140), desc = str(d.desc, 1200), date = str(d.date, 10), time = str(d.time, 5), dur = Math.round(Number(d.dur)), link = str(d.link, 500);
  const mailMin = d.mailMin === undefined || d.mailMin === '' || d.mailMin === null ? (old ? Number(old.mailMin) || 60 : 60) : Math.round(Number(d.mailMin));
  if (title.length < 4) throw fail(400, 'BAD_TITLE');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !isFinite(Date.parse(date + 'T' + time + ':00+06:00'))) throw fail(400, 'BAD_TIME');
  if (!(dur >= 15 && dur <= 480)) throw fail(400, 'BAD_DURATION');
  if (!(mailMin >= 5 && mailMin <= 2880)) throw fail(400, 'BAD_MAILMIN');
  /* with webinars in the site's classroom the link may stay empty; a link that IS given must still be a Meet / Zoom one */
  if (link ? !LINK.test(link) : !room) throw fail(400, 'BAD_LINK');
  /* the thumbnail: a new picture (checked), or the one already saved. A new webinar must have one. */
  const pic = typeof d.thumb === 'string' && /^data:/.test(d.thumb) ? d.thumb : '';
  if (pic && (!PIC.test(pic) || pic.length > 700000)) throw fail(400, 'BAD_THUMB');
  if (!pic && !(old && old.thumbV)) throw fail(400, 'NEEDS_THUMB');
  /* the custom questions: a form that does not send them leaves the saved ones as they are */
  const questions = d.questions === undefined ? (old && Array.isArray(old.questions) ? old.questions : []) : WQ.clean(d.questions);
  /* the video: a form that does not send it leaves the saved one as it is; an empty box removes it */
  const video = d.video === undefined ? (old && old.video) || '' : str(d.video, 300);
  if (video && !ytIdOf(video)) throw fail(400, 'BAD_VIDEO');
  return { title, desc, date, time, dur, link, mailMin, pic, questions, video };
}
const mentorName = async id => {
  const p = await SB.rest('profiles?id=eq.' + enc(id) + '&select=role,full_name,email&limit=1'); if (p === null) throw fail(503, 'DB_ERROR');
  if (!p[0] || p[0].role !== 'teacher') throw fail(400, 'BAD_MENTOR');
  return { name: str(p[0].full_name, 120), email: p[0].email || '' };
};
const saveThumb = async (w, pic, by) => { if (!pic) return; await putRow(THUMB, w.id, { id: w.id, thumb: pic }, by); w.thumbV = picHash(pic); };
/* a new time or a new link must reach people again: everyone is due the e-mail once more */
const remail = async (w, by) => {
  w.hostMailed = ''; w.round = (Number(w.round) || 0) + 1; await putRow(COL, w.id, w, by);
  for (const r of (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).filter(x => x.mailed)) { r.mailed = ''; r.round = (Number(r.round) || 0) + 1; await putRow(REG, r.id, r); }
};
/* admin: create (no id) or change a webinar card. A card the admin creates is public at once. */
const save = async (raw, by) => {
  const d = raw || {}, id = str(d.id, 40);
  const old = id ? await getRow(COL, id) : null; if (id && !live(old)) throw fail(404, 'NOT_FOUND');
  const pol = await VID.settings(), f = fields(d, old, VID.webinarMode(pol) === 'room'), mentor = str(d.mentor, 60); if (!mentor) throw fail(400, 'BAD_MENTOR');
  const m = await mentorName(mentor);
  /* the status box changes open / closed / cancelled; a card that waits for approval is decided with decide(), not here */
  const status = old && (old.status === 'pending' || old.status === 'rejected') ? old.status : ['open', 'closed', 'cancelled'].includes(d.status) ? d.status : (old ? old.status : 'open');
  const w = Object.assign({}, old || {}, { id: old ? old.id : 'wb_' + crypto.randomBytes(5).toString('hex'), title: f.title, desc: f.desc, date: f.date, time: f.time, dur: f.dur, link: f.link, mentor, mentorName: m.name, mailMin: f.mailMin, status, questions: f.questions, video: f.video });
  if (!old) { w.created = new Date().toISOString(); w.by = by; w.hostMailed = ''; if (endOf(w) <= Date.now()) throw fail(400, 'IN_PAST'); }
  const changed = old && PUBLIC.includes(old.status) && (old.date !== f.date || old.time !== f.time || old.link !== f.link);
  await saveThumb(w, f.pic, by);
  await putRow(COL, w.id, w, by);
  if (changed) await remail(w, by);
  return adminView(w, (await counts())[w.id], Date.now(), pol);
};
/* a MENTOR creates a webinar (no id) or corrects one that still waits or was rejected. It is 'pending' until an admin approves it. */
const hostSave = async (uid, raw) => {
  const d = raw || {}, id = str(d.id, 40);
  const old = id ? await getRow(COL, id) : null;
  if (id && (!live(old) || old.mentor !== uid)) throw fail(404, 'NOT_FOUND');
  if (old && !(old.status === 'pending' || old.status === 'rejected')) throw fail(409, 'LOCKED');   /* approved: only an admin changes it now */
  const pol = await VID.settings(), m = await mentorName(uid), f = fields(d, old, VID.webinarMode(pol) === 'room');
  const w = Object.assign({}, old || {}, { id: old ? old.id : 'wb_' + crypto.randomBytes(5).toString('hex'), title: f.title, desc: f.desc, date: f.date, time: f.time, dur: f.dur, link: f.link, mentor: uid, mentorName: m.name, mailMin: f.mailMin, status: 'pending', reason: '', byMentor: true, questions: f.questions, video: f.video });
  if (endOf(w) <= Date.now()) throw fail(400, 'IN_PAST');
  if (!old) { w.created = new Date().toISOString(); w.by = uid; w.hostMailed = ''; }
  await saveThumb(w, f.pic, uid);
  await putRow(COL, w.id, w, uid);
  await mail('asked', Object.assign({ id: w.id + '-' + (old ? Date.now() : 'new'), name: m.name }, cardOf(w)));
  return Object.assign(pub(w, 0, Date.now()), { over: false, link: w.link, videoUrl: w.video || '', join: joinOf(w, pol), reason: '', mailMin: w.mailMin, names: [], people: [] });
};
/* admin: approve a waiting webinar (it becomes public) or reject it with a reason */
const decide = async (id, what, reason, by) => {
  const w = await getRow(COL, String(id || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  if (!(w.status === 'pending' || (what === 'approve' && w.status === 'rejected'))) throw fail(409, 'ALREADY_DECIDED');
  if (what === 'approve') {
    if (endOf(w) <= Date.now()) throw fail(400, 'IN_PAST');
    if (!w.thumbV) throw fail(400, 'NEEDS_THUMB');
    Object.assign(w, { status: 'open', reason: '', decidedAt: new Date().toISOString(), decidedBy: by });
  } else if (what === 'reject') {
    const why = str(reason, 400); if (why.length < 5) throw fail(400, 'REASON_REQUIRED');
    Object.assign(w, { status: 'rejected', reason: why, decidedAt: new Date().toISOString(), decidedBy: by });
  } else throw fail(400, 'BAD_REQUEST');
  await putRow(COL, w.id, w, by);
  const m = w.mentor ? await SB.rest('profiles?id=eq.' + enc(w.mentor) + '&select=email,full_name&limit=1') : null;
  if (m && m[0] && m[0].email) await mail(what === 'approve' ? 'approved' : 'rejected', Object.assign({ id: w.id + '-' + w.decidedAt, name: m[0].full_name || w.mentorName, email: m[0].email, reason: w.reason }, cardOf(w)));
  return adminView(w, (await counts())[w.id], Date.now(), await VID.settings());
};
/* remove a webinar from every list (the registrations stay in the records) */
const remove = async (id, by) => {
  const w = await getRow(COL, String(id || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  w.deleted = true; w.status = 'cancelled'; await putRow(COL, w.id, w, by); return true;
};
/* the webinar's own classroom on this site (used by server/classroom.js): may this person go in now, and as what?
   In: the host mentor and super / academic admins (as hosts), and everyone who registered. From 15 minutes before the start
   until 30 minutes after the end. A webinar that has its own Meet / Zoom link has no classroom. */
const roomEntry = async (who, wid) => {
  const w = await getRow(COL, String(wid || '')); if (!live(w) || !PUBLIC.includes(w.status)) throw fail(404, 'NOT_FOUND');
  const pol = await VID.settings();
  if (w.link || VID.webinarMode(pol) !== 'room') throw fail(404, 'NOT_FOUND');
  const staff = who.role === 'admin' && ['super', 'academic'].includes(who.level), host = staff || w.mentor === who.user.id;
  if (!host && !(await getRow(REG, w.id + '_' + who.user.id))) throw fail(403, 'NOT_REGISTERED', { path: pathOf(w) });
  return Object.assign({ id: w.id, title: w.title, host, mentor: w.mentor === who.user.id }, windowOf(w));
};
/* from 15 minutes before the start until 30 minutes after the end */
const windowOf = w => {
  const now = Date.now(), from = startOf(w) - 15 * 60000, until = endOf(w) + 30 * 60000;
  if (now > until) throw fail(400, 'CLASS_OVER');
  if (now < from) { const d = new Date(from + 6 * 3600000), today = new Date(now + 6 * 3600000).toISOString().slice(0, 10) === w.date;
    throw fail(400, 'NOT_OPEN', { opensAt: today ? String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') : '', date: w.date, time: w.time }); }
  return { exp: Math.floor(until / 1000), start: startOf(w), minutes: Number(w.dur) || 60 };
};
/* the same door for a person who registered without logging in, opened by the personal key from their e-mail */
const guestEntry = async (wid, k) => {
  const w = await getRow(COL, String(wid || '')); if (!live(w) || !PUBLIC.includes(w.status)) throw fail(404, 'NOT_FOUND');
  const pol = await VID.settings();
  if (w.link || VID.webinarMode(pol) !== 'room') throw fail(404, 'NOT_FOUND');
  const m = /^(g[0-9a-f]{24}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([0-9a-f]{32})$/.exec(String(k || '')), rowId = m ? w.id + '_' + m[1] : '', want = m ? sigOf(rowId) : '';
  if (!want || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(m[2]))) throw fail(403, 'NOT_REGISTERED', { path: pathOf(w) });
  const r = await getRow(REG, rowId);
  if (!r) throw fail(403, 'NOT_REGISTERED', { path: pathOf(w) });   /* the entry was replaced by a logged-in registration */
  return Object.assign({ id: w.id, title: w.title, name: r.name, uid: m[1] }, windowOf(w));
};
/* admin: send the link now to whoever has not had it (whatever the clock says). Call again while `left` is above 0. */
const mailNow = async id => {
  const w = await getRow(COL, String(id || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  if (w.status === 'cancelled') throw fail(409, 'CANCELLED');
  if (!PUBLIC.includes(w.status)) throw fail(409, 'NOT_APPROVED');
  if (!require('./mail').on()) throw fail(503, 'MAIL_OFF');
  return sendLinks(w, 7000, await VID.settings());
};

module.exports = { joinOf, roomEntry, guestEntry, registerGuest, guestKey, LINK, publicList, publicOne, thumbFile, pathOf, mine, register, tick, hostList, hostSave, decide, adminList, adminRegs, save, remove, mailNow, startOf, endOf, linkOut, fail };
