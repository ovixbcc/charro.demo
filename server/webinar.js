/* Webinars (owner, 21 Dec 2026): free live sessions that any mentor can host. Anyone can register with a Google login.

     - An ADMIN creates the webinar card: title, short description, date and time (Dhaka), length, the host mentor, and the
       Google Meet or Zoom link. Mentors do not create webinars themselves.
     - A visitor logs in with Google and registers with a phone number and a district of Bangladesh. The name comes from the
       Google account and can be corrected on the form; the picture is the Google picture.
     - The join link is never public. Before the start (settings per webinar: `mailMin` minutes, 60 by default) every registered
       person gets one e-mail with the link; someone who registers after that gets the link straight away. From that moment the
       registered person also sees the link on the webinar page.
     - The host mentor sees how many registered and their NAMES only: never a phone number, an e-mail or a district.
       The admin sees everything.

   admin_records collection 'webinars', id 'wb_' + 10 hex:
     { id, title, desc, date 'YYYY-MM-DD', time 'HH:MM' (Asia/Dhaka), dur (minutes), mentor (the host's account id), mentorName,
       link, mailMin, status 'open' | 'closed' (no new registrations) | 'cancelled', hostMailed, created, by, deleted }
   admin_records collection 'webinar_regs', id = <webinar id> + '_' + <account id>:
     { id, wid, uid, name, email, phone, district, avatar, at, mailed (when the link was e-mailed, '' = not yet) } */
const crypto = require('crypto');
const SB = require('../api/_sb');
const enc = encodeURIComponent;
const COL = 'webinars', REG = 'webinar_regs';
const PHONE = /^(?:\+?88)?01[3-9]\d{8}$/;
const LINK = /^https:\/\/(meet\.google\.com|(?:[a-z0-9-]+\.)?zoom\.us)\/[^\s<>"']{3,400}$/i;
const DISTRICTS = ['Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura', 'Brahmanbaria', 'Chandpur', 'Chapainawabganj', 'Chattogram', 'Chuadanga', "Cox's Bazar", 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur',
  'Feni', 'Gaibandha', 'Gazipur', 'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore', 'Jhalokathi', 'Jhenaidah', 'Joypurhat', 'Khagrachhari', 'Khulna', 'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat',
  'Madaripur', 'Magura', 'Manikganj', 'Meherpur', 'Moulvibazar', 'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj', 'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna', 'Panchagarh',
  'Patuakhali', 'Pirojpur', 'Rajbari', 'Rajshahi', 'Rangamati', 'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur', 'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon'];

const fail = (status, code) => Object.assign(new Error(code), { status, code });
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
const linkOut = (w, now) => w.status !== 'cancelled' && !!w.link && (now || Date.now()) >= mailFrom(w) && !over(w, now);
const live = w => w && !w.deleted;

const all = async () => (await listOf(COL)).filter(live).sort((a, b) => startOf(a) - startOf(b));
const counts = async () => { const m = {}; (await listOf(REG)).forEach(r => { m[r.wid] = (m[r.wid] || 0) + 1; }); return m; };

/* what anyone may see of a webinar: never the link, never who registered */
const pub = (w, n, now) => ({ id: w.id, title: w.title, desc: w.desc || '', date: w.date, time: w.time, dur: w.dur, mentorName: w.mentorName || '', mentor: w.mentor || '',
  status: w.status, regs: n || 0, start: new Date(startOf(w)).toISOString(), state: (now || Date.now()) >= startOf(w) ? 'live' : 'upcoming' });

/* the public list: webinars that are not over yet and not cancelled, the nearest first */
const publicList = async () => {
  const now = Date.now(), ws = (await all()).filter(w => w.status !== 'cancelled' && !over(w, now));
  if (!ws.length) return { webinars: [] };
  const c = await counts();
  return { webinars: ws.map(w => pub(w, c[w.id], now)) };
};

/* this account's registrations: { <webinar id>: { name, phone, district, at, link } }. The link is there only once it is out. */
const mine = async uid => {
  const regs = await listOf(REG, '&data->>uid=eq.' + enc(uid)); if (!regs.length) return {};
  const ws = await all(), now = Date.now(), out = {};
  regs.forEach(r => { const w = ws.find(x => x.id === r.wid); if (!w) return;
    out[r.wid] = { name: r.name, phone: r.phone, district: r.district, at: r.at, link: linkOut(w, now) ? w.link : '' }; });
  return out;
};

/* register (or correct an earlier registration). user = { id, email, name, avatar } from the verified login. */
const register = async (user, wid, d) => {
  const w = await getRow(COL, String(wid || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  const now = Date.now();
  if (w.status === 'cancelled') throw fail(409, 'CANCELLED');
  if (over(w, now)) throw fail(409, 'OVER');
  const id = w.id + '_' + user.id, old = await getRow(REG, id);
  if (!old && w.status !== 'open') throw fail(409, 'CLOSED');
  const name = str(d && d.name, 80) || str(user.name, 80), phone = digits(d && d.phone), district = str(d && d.district, 40);
  if (name.length < 2) throw fail(400, 'BAD_NAME');
  if (!PHONE.test(phone)) throw fail(400, 'BAD_PHONE');
  if (!DISTRICTS.includes(district)) throw fail(400, 'BAD_DISTRICT');
  const out = linkOut(w, now);
  const row = Object.assign({}, old || {}, { id, wid: w.id, uid: user.id, name, email: str(user.email, 200), phone, district, avatar: str(user.avatar, 500), at: old ? old.at : new Date(now).toISOString() });
  if (!old) row.mailed = '';
  await putRow(REG, id, row);
  if (!old) {
    /* registered after the link went out: it comes with the confirmation, and the reminder run has nothing left to do for this person */
    const sent = await mail(out ? 'registeredLink' : 'registered', Object.assign({ name, email: row.email, id }, cardOf(w), out ? { link: w.link } : {}));
    if (out && sent) { row.mailed = new Date().toISOString(); try { await putRow(REG, id, row); } catch (e) { /* the reminder run would send it once more at worst */ } }
  }
  return { name, phone, district, at: row.at, link: out ? w.link : '', fresh: !old };
};
const cardOf = w => ({ title: w.title, date: w.date, time: w.time, dur: w.dur, mentorName: w.mentorName || '', mailMin: Number(w.mailMin) || 60 });

/* send the link to everyone of one webinar who has not had it yet. Stops when the time budget is used; the rest goes in the next run. */
async function sendLinks(w, budgetMs) {
  const until = Date.now() + (budgetMs || 7000);
  const regs = (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).filter(r => !r.mailed && r.email);
  let sent = 0, failed = 0, i = 0;
  if (w.mentor && !w.hostMailed) {
    const h = await SB.rest('profiles?id=eq.' + enc(w.mentor) + '&select=email,full_name&limit=1');
    const em = h && h[0] && h[0].email;
    if (em && await mail('host', Object.assign({ name: (h[0].full_name || w.mentorName), email: em, id: w.id, link: w.link, regs: regs.length, round: Number(w.round) || 0 }, cardOf(w)))) {
      const cur = await getRow(COL, w.id); if (cur) { cur.hostMailed = new Date().toISOString(); await putRow(COL, w.id, cur); }
    }
  }
  while (i < regs.length && Date.now() < until) {
    const part = regs.slice(i, i + 4); i += part.length;
    await Promise.all(part.map(async r => {
      const ok = await mail('link', Object.assign({ name: r.name, email: r.email, id: r.id, link: w.link, round: Number(r.round) || 0 }, cardOf(w)));
      if (!ok) { failed++; return; }
      r.mailed = new Date().toISOString(); sent++;
      try { await putRow(REG, r.id, r); } catch (e) { /* the mail's own key stops a second copy */ }
    }));
  }
  return { sent, failed, left: regs.length - sent };
}
/* the reminder run (called every few minutes with the intro-class reminders): every webinar whose link is due and that is not over */
const tick = async () => {
  const now = Date.now(), due = (await all()).filter(w => linkOut(w, now));
  let sent = 0, left = 0;
  for (const w of due) { const r = await sendLinks(w, 6000); sent += r.sent; left += r.left; }
  return { webinars: due.length, webinarMails: sent, webinarLeft: left };
};

/* ---------- the host mentor ---------- */
/* the mentor's own webinars with the NAMES of the people who registered: no phone, no e-mail, no district, no picture address */
const hostList = async uid => {
  const ws = (await all()).filter(w => w.mentor === uid); if (!ws.length) return { webinars: [] };
  const regs = await listOf(REG), now = Date.now();
  return { webinars: ws.sort((a, b) => startOf(b) - startOf(a)).map(w => {
    const mine = regs.filter(r => r.wid === w.id).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    return Object.assign(pub(w, mine.length, now), { over: over(w, now), link: w.link || '', names: mine.map(r => r.name) }); }) };
};

/* ---------- the admin ---------- */
const adminView = (w, n, now) => Object.assign(pub(w, n, now), { link: w.link || '', mailMin: Number(w.mailMin) || 60, over: over(w, now), linkOut: linkOut(w, now), hostMailed: w.hostMailed || '', created: w.created || '' });
const mentors = async () => {
  const r = await SB.rest('profiles?role=eq.teacher&select=id,full_name&limit=2000'); if (r === null) throw fail(503, 'DB_ERROR');
  return r.map(x => ({ id: x.id, name: x.full_name || '' })).filter(x => x.name).sort((a, b) => a.name.localeCompare(b.name));
};
const adminList = async () => {
  const [ws, c, ms] = await Promise.all([all(), counts(), mentors()]), now = Date.now();
  const regs = await listOf(REG), mailed = {}; regs.forEach(r => { if (r.mailed) mailed[r.wid] = (mailed[r.wid] || 0) + 1; });
  return { rows: ws.sort((a, b) => startOf(b) - startOf(a)).map(w => Object.assign(adminView(w, c[w.id], now), { mailed: mailed[w.id] || 0 })), mentors: ms, districts: DISTRICTS };
};
/* everyone registered for one webinar, with everything */
const adminRegs = async wid => {
  const w = await getRow(COL, String(wid || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  const regs = (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  return { id: w.id, title: w.title, regs: regs.map(r => ({ uid: r.uid, name: r.name, email: r.email, phone: r.phone, district: r.district, avatar: r.avatar || '', at: r.at, mailed: r.mailed || '' })) };
};
/* create (no id) or change a webinar card */
const save = async (raw, by) => {
  const d = raw || {}, id = str(d.id, 40);
  const old = id ? await getRow(COL, id) : null; if (id && !live(old)) throw fail(404, 'NOT_FOUND');
  const title = str(d.title, 140), desc = str(d.desc, 1200), date = str(d.date, 10), time = str(d.time, 5), dur = Math.round(Number(d.dur)), link = str(d.link, 500), mentor = str(d.mentor, 60);
  const mailMin = d.mailMin === undefined || d.mailMin === '' || d.mailMin === null ? (old ? old.mailMin : 60) : Math.round(Number(d.mailMin));
  if (title.length < 4) throw fail(400, 'BAD_TITLE');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !isFinite(Date.parse(date + 'T' + time + ':00+06:00'))) throw fail(400, 'BAD_TIME');
  if (!(dur >= 15 && dur <= 480)) throw fail(400, 'BAD_DURATION');
  if (!(mailMin >= 5 && mailMin <= 2880)) throw fail(400, 'BAD_MAILMIN');
  if (!LINK.test(link)) throw fail(400, 'BAD_LINK');
  let mentorName = '';
  if (mentor) {
    const p = await SB.rest('profiles?id=eq.' + enc(mentor) + '&select=role,full_name&limit=1'); if (p === null) throw fail(503, 'DB_ERROR');
    if (!p[0] || p[0].role !== 'teacher') throw fail(400, 'BAD_MENTOR');
    mentorName = str(p[0].full_name, 120);
  } else throw fail(400, 'BAD_MENTOR');
  const status = ['open', 'closed', 'cancelled'].includes(d.status) ? d.status : (old ? old.status : 'open');
  const w = Object.assign({}, old || {}, { id: old ? old.id : 'wb_' + crypto.randomBytes(5).toString('hex'), title, desc, date, time, dur, link, mentor, mentorName, mailMin, status });
  if (!old) { w.created = new Date().toISOString(); w.by = by; w.hostMailed = ''; if (endOf(w) <= Date.now()) throw fail(400, 'IN_PAST'); }
  /* a new time or a new link must reach people again: everyone is due the e-mail once more */
  const changed = old && (old.date !== date || old.time !== time || old.link !== link);
  await putRow(COL, w.id, w, by);
  if (changed) {
    w.hostMailed = ''; w.round = (Number(w.round) || 0) + 1; await putRow(COL, w.id, w, by);
    for (const r of (await listOf(REG, '&data->>wid=eq.' + enc(w.id))).filter(x => x.mailed)) { r.mailed = ''; r.round = (Number(r.round) || 0) + 1; await putRow(REG, r.id, r); }
  }
  return adminView(w, (await counts())[w.id], Date.now());
};
/* remove a webinar from every list (the registrations stay in the records) */
const remove = async (id, by) => {
  const w = await getRow(COL, String(id || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  w.deleted = true; w.status = 'cancelled'; await putRow(COL, w.id, w, by); return true;
};
/* admin: send the link now to whoever has not had it (whatever the clock says). Call again while `left` is above 0. */
const mailNow = async id => {
  const w = await getRow(COL, String(id || '')); if (!live(w)) throw fail(404, 'NOT_FOUND');
  if (w.status === 'cancelled') throw fail(409, 'CANCELLED');
  if (!require('./mail').on()) throw fail(503, 'MAIL_OFF');
  return sendLinks(w, 7000);
};

module.exports = { DISTRICTS, LINK, publicList, mine, register, tick, hostList, adminList, adminRegs, save, remove, mailNow, startOf, endOf, linkOut, fail };
