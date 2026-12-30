/* Transactional e-mail (Resend).

   One small module: a provider call and five messages. Nothing here is allowed to break the thing that
   triggered it. A payment, an approval or a course going live is saved first; the e-mail is a courtesy
   after it, so every function below catches its own errors, returns true/false and never throws.

   Needs two environment variables (Vercel): RESEND_API_KEY and MAIL_FROM ("Chaatro <no-reply@chaatro.com>").
   Without a key nothing is sent and nothing fails, which is also how the automated tests run.

   Every message is in English. The same Idempotency-Key is used for the same
   event, so a payment page that is opened twice cannot send two receipts. */
const SB = require('../api/_sb');
const TF = require('../api/_fetch');
const enc = encodeURIComponent;

const ev = n => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const SITE = 'https://www.chaatro.com';
const SUPPORT = 'hello@chaatro.com';
const on = () => !!ev('RESEND_API_KEY');
const from = () => ev('MAIL_FROM') || 'Chaatro <no-reply@chaatro.com>';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const first = n => String(n || '').trim().split(/\s+/)[0] || '';

/* ---------- the shared frame: small logo on top, white body, plain footer ---------- */
const BRAND = '#6d4bd8';
const frame = (title, body, foot) => `<!doctype html><html><body style="margin:0;background:#f4f2fb;font-family:Arial,Helvetica,sans-serif;color:#1f1a33">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2fb;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e6e1f5">
<tr><td style="padding:18px 24px;border-bottom:3px solid ${BRAND}"><a href="${SITE}" style="text-decoration:none"><img src="${SITE}/img/logo.png" alt="Chaatro" height="30" style="height:30px;width:auto;vertical-align:middle;border:0"></a></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.6"><h2 style="margin:0 0 14px;font-size:19px;color:#1f1a33">${esc(title)}</h2>${body}</td></tr>
<tr><td style="padding:14px 24px;background:#faf9fe;font-size:12px;color:#6b6585;border-top:1px solid #eee9f8">${foot || `This is an automated message from Chaatro. Questions? Write to <a href="mailto:${SUPPORT}" style="color:${BRAND}">${SUPPORT}</a>`}</td></tr>
</table></td></tr></table></body></html>`;

const p = s => `<p style="margin:0 0 12px">${s}</p>`;
const btn = (href, label) => `<p style="margin:18px 0"><a href="${esc(href)}" style="background:${BRAND};color:#fff;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:bold;display:inline-block">${esc(label)}</a></p>`;
const hr = '<hr style="border:0;border-top:1px solid #eee9f8;margin:18px 0">';
const ol = items => `<ol style="margin:0 0 12px;padding-left:20px">${items.map(x => `<li style="margin:0 0 6px">${x}</li>`).join('')}</ol>`;
const taka = n => '৳' + Number(n || 0).toLocaleString('en-US');

/* plain-text twin of the page, for mail programs that do not show HTML */
const plain = html => String(html).replace(/<\/(p|li|h2|tr)>/g, '\n').replace(/<br\s*\/?>/g, '\n').replace(/<hr[^>]*>/g, '\n----\n').replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '$2 ($1)').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();

/* ---------- the provider call ---------- */
/* at: (optional) a time in the future, in milliseconds: the mail service keeps the mail and sends it then (up to 30 days ahead).
   wantId: answer with the mail service's id of the mail ('' when it failed) instead of true / false, so a kept mail can be cancelled. */
const send = async ({ to, subject, html, key, replyTo, attachments, at, wantId }) => {
  try {
    if (!on() || !EMAIL.test(String(to || ''))) return wantId ? '' : false;
    /* the invented accounts of the staging test data: nothing is sent (a bounce would hurt the domain's name), and the caller carries on as if it was */
    if (/@seed\.chaatro\.test$/i.test(String(to).trim())) return wantId ? 'seed' : true;
    const headers = { Authorization: 'Bearer ' + ev('RESEND_API_KEY'), 'Content-Type': 'application/json' };
    if (key) headers['Idempotency-Key'] = String(key).slice(0, 250);
    const r = await TF.timedFetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify(Object.assign({ from: from(), to: [to], reply_to: EMAIL.test(String(replyTo || '')) ? replyTo : SUPPORT, subject, html, text: plain(html) }, at && at > Date.now() + 60000 ? { scheduled_at: new Date(at).toISOString() } : {}, attachments && attachments.length ? { attachments } : {})) }, attachments && attachments.length ? 20000 : 8000);
    if (!r.ok) { console.error('mail failed', r.status, (await r.text()).slice(0, 200)); return wantId ? '' : false; }
    if (wantId) { let j = null; try { j = await r.json(); } catch (e) { j = null; } return String((j && j.id) || 'sent'); }
    return true;
  } catch (e) { console.error('mail error', String(e.message || e)); return wantId ? '' : false; }
};

/* ---------- who to write to ---------- */
const profileOf = async id => {
  if (!/^[0-9a-f-]{36}$/i.test(String(id || ''))) return null;
  const r = await SB.rest('profiles?id=eq.' + enc(id) + '&select=full_name,email&limit=1');
  return Array.isArray(r) && r[0] ? { name: r[0].full_name || '', email: r[0].email || '' } : null;
};
const courseTitle = async cid => {
  if (!cid) return { bn: '', en: '' };
  const r = await SB.rest('admin_records?collection=eq.courses&id=eq.' + enc(cid) + '&select=data&limit=1');
  const t = Array.isArray(r) && r[0] && r[0].data && r[0].data.title || {};
  return { bn: t.bn || t.en || '', en: t.en || t.bn || '' };
};

/* ---------- 1. payment receipt (student) ---------- */
const receipt = async (txn, pre) => {
  try {
    if (!on() || !txn) return false;
    const o = pre ? [pre.o] : await SB.rest('orders?txn=eq.' + enc(txn) + '&select=txn,user_id,amount,cid,gateway,status&limit=1');
    if (!Array.isArray(o) || !o[0] || o[0].status !== 'SUCCESS' || o[0].gateway === 'free' || !(Number(o[0].amount) > 0)) return false;
    const [u, c] = pre ? [pre.u, pre.c] : await Promise.all([profileOf(o[0].user_id), courseTitle(o[0].cid)]);
    if (!u || !u.email) return false;
    const n = esc(first(u.name) || 'there'), amt = taka(o[0].amount), tx = esc(txn);
    const body = p(`Hi ${n}, we received your payment of ${amt} for <b>${esc(c.en)}</b>.`) + p(`Transaction ID: <b>${tx}</b>`)
      + p('You can now open the course from your student portal.') + btn(SITE + '/#portal', 'Open portal');
    return await send({ to: u.email, subject: 'Payment received: ' + (c.en || c.bn), html: frame('Payment received', body), key: pre ? null : 'receipt-' + txn });
  } catch (e) { console.error('receipt mail', String(e.message || e)); return false; }
};

/* ---------- 2. instalment reminders (student): 7 days to 2 days before, the day before, and when the course closes ---------- */
const DUE_STAGES = {
  early:    { subject: (d, t) => 'Instalment due on ' + d + ': ' + t, head: 'Instalment due', line: (amt, t, d) => `your next instalment of ${amt} for <b>${t}</b> is due on <b>${d}</b>.`, tail: 'Pay on time to keep your classes open.' },
  tomorrow: { subject: (d, t) => 'Instalment due tomorrow: ' + t, head: 'Instalment due tomorrow', line: (amt, t, d) => `your instalment of ${amt} for <b>${t}</b> is due tomorrow, <b>${d}</b>.`, tail: 'Pay today or tomorrow to keep your classes open.' },
  late:     { subject: (d, t) => 'Your classes are closed until you pay: ' + t, head: 'Instalment overdue', line: (amt, t, d) => `your instalment of ${amt} for <b>${t}</b> was due on <b>${d}</b>, so the classes, files and messages of this course are closed for now.`, tail: 'Pay the instalment and they open again at once. Your other courses are not affected.' },
};
const dueSoon = async ({ userId, cid, title, amount, date, pre, stage }) => {
  try {
    if (!on()) return false;
    const st = DUE_STAGES[stage] || DUE_STAGES.early, key0 = DUE_STAGES[stage] ? stage + '-' : '';
    const u = pre ? pre.u : await profileOf(userId); if (!u || !u.email) return false;
    const t = title && typeof title === 'object' ? { bn: title.bn || title.en || '', en: title.en || title.bn || '' } : { bn: String(title || ''), en: String(title || '') };
    const n = esc(first(u.name) || 'there'), amt = taka(amount), d = esc(date);
    const body = p(`Hi ${n}, ` + st.line(amt, esc(t.en), d)) + p(st.tail) + btn(SITE + '/#s-paysub-' + enc(String(cid || '')), 'Pay now');
    return await send({ to: u.email, subject: st.subject(date, t.en || t.bn), html: frame(st.head, body), key: pre ? null : 'due-' + key0 + userId + '-' + cid + '-' + date });
  } catch (e) { console.error('due mail', String(e.message || e)); return false; }
};

/* ---------- 3. teacher approved: welcome + the whole onboarding guide in one mail ---------- */
const teacherApproved = async ({ appId, email, name }) => {
  try {
    if (!on()) return false;
    const n = esc(first(name) || 'there');
    const en = ol([
      '<b>Sign in</b> to the mentor portal.',
      '<b>Complete your profile:</b> photo, subjects, bio and education. Your verified application photo stays as your profile picture.',
      '<b>Connect Zoom</b> so class meeting links are created for you.',
      '<b>Create your first course:</b> program, subject, price, weekly schedule and description.',
      '<b>Choose your formats:</b> one-to-one, group or both, and whether students can pay in instalments.',
      '<b>Go live:</b> an admin reviews the course, and you get an e-mail the moment it is live.',
      '<b>Teach and get paid:</b> run classes from the portal, take attendance, track earnings and request payouts.']);
    const body = p(`Hi ${n}, congratulations. Your mentor application is approved and you are now a Chaatro mentor. Here is how to get your first class running:`) + en
      + btn(SITE + '/#portal', 'Open mentor portal')
      + p(`Need help? Write to <a href="mailto:${SUPPORT}" style="color:${BRAND}">${SUPPORT}</a>.`);
    return await send({ to: email, subject: 'Congratulations, you are now a Chaatro mentor', html: frame('Welcome to Chaatro', body), key: appId ? 'tapproved-' + appId : null });
  } catch (e) { console.error('approved mail', String(e.message || e)); return false; }
};

/* ---------- 4. teacher rejected ---------- */
const teacherRejected = async ({ appId, email, name }) => {
  try {
    if (!on()) return false;
    const n = esc(first(name) || 'there');
    const body = p(`Hi ${n}, thank you for applying. We are unable to approve your application at this time.`)
      + p(`If you think this is a mistake, write to <a href="mailto:${SUPPORT}" style="color:${BRAND}">${SUPPORT}</a>.`);
    return await send({ to: email, subject: 'Update on your Chaatro mentor application', html: frame('Application update', body), key: appId ? 'trejected-' + appId : null });
  } catch (e) { console.error('rejected mail', String(e.message || e)); return false; }
};

/* ---------- 5. a course went live (teacher) ---------- */
/* A new mentor application has arrived: tell the people who review them. Goes to ADMIN_NOTIFY (one or more addresses, comma
   separated) or, when that is not set, to the owner's admin address. One mail per application (the reference is the key). */
const ADMIN_DEFAULT = 'ovixbcc@gmail.com';
/* cancel a mail that is still waiting for its time (see `at` above). True when the mail service accepted the cancel. */
const cancelKept = async id => {
  try { if (!on() || !/^[0-9a-f-]{20,60}$/i.test(String(id || ''))) return false;
    const r = await TF.timedFetch('https://api.resend.com/emails/' + encodeURIComponent(id) + '/cancel', { method: 'POST', headers: { Authorization: 'Bearer ' + ev('RESEND_API_KEY') } }, 8000); return !!(r && r.ok);
  } catch (e) { return false; }
};
const adminList = () => { const l = ev('ADMIN_NOTIFY').split(',').map(x => x.trim()).filter(x => EMAIL.test(x)); return l.length ? l.slice(0, 5) : [ADMIN_DEFAULT]; };
const newApplication = async ({ ref, name, email, phone, institution, subjects }) => {
  const row = (k, v) => v ? `<tr><td style="padding:4px 12px 4px 0;color:#6b6488">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '';
  const html = frame('New mentor application', p('A new mentor application was submitted on Chaatro.com and is waiting for review.') +
    `<table style="border-collapse:collapse;margin:0 0 12px">${row('Reference', ref)}${row('Name', name)}${row('E-mail', email)}${row('Phone', phone)}${row('Institution', institution)}${row('Subjects', (subjects || []).slice(0, 8).join(', '))}</table>` +
    btn(SITE + '/#a-applications', 'Open mentor applications') + p('You are receiving this because you review mentor applications.'));
  let sent = 0;
  for (const to of adminList()) if (await send({ to, subject: 'New mentor application: ' + String(name || '').slice(0, 80), html, key: 'newapp-' + ref + '-' + to })) sent++;
  return sent;
};
/* A message from the website's contact form: a copy goes to the support inbox. "Reply" answers the sender when they gave an e-mail.
   What the visitor typed is escaped and never turned into a link. */
const CONTACT_TOPIC = { s: 'About a course', t: 'Wants to teach', p: 'Payment', o: 'Other' };
const newContact = async ({ name, phone, email, topic, message }) => {
  const row = (k, v) => v ? `<tr><td style="padding:4px 12px 4px 0;color:#6b6488">${esc(k)}</td><td style="padding:4px 0"><b>${esc(v)}</b></td></tr>` : '';
  const who = String(name || '').replace(/\s+/g, ' ').slice(0, 80);
  const html = frame('New contact message', p('Someone sent a message through the contact page of Chaatro.com.') +
    `<table style="border-collapse:collapse;margin:0 0 12px">${row('Name', name)}${row('Phone', phone)}${row('E-mail', email)}${row('Topic', CONTACT_TOPIC[topic] || topic)}</table>` +
    p(esc(message).replace(/\r?\n/g, '<br>')) + btn(SITE + '/#a-support', 'Open in the admin panel') +
    p(email ? 'Replying to this e-mail answers the sender.' : 'The sender gave no e-mail address: please call the number above.'));
  return send({ to: SUPPORT, subject: 'Contact message: ' + who, html, replyTo: email });
};
const courseLive = async ({ cid, teacherId, version, pre }) => {
  try {
    if (!on()) return false;
    const [u, c] = pre ? [pre.u, pre.c] : await Promise.all([profileOf(teacherId), courseTitle(cid)]);
    if (!u || !u.email) return false;
    const n = esc(first(u.name) || 'there'), link = SITE + '/#course-' + encodeURIComponent(cid);
    const body = p(`Hi ${n}, your course <b>${esc(c.en)}</b> is now live and students can enroll.`)
      + p('Share this link to bring in your first students.') + btn(link, 'View course');
    return await send({ to: u.email, subject: 'Your course is live on Chaatro: ' + (c.en || c.bn), html: frame('Your course is live', body), key: pre ? null : 'live-' + cid + '-' + (version || 0) });
  } catch (e) { console.error('live mail', String(e.message || e)); return false; }
};


/* ---------- 6. a message an admin writes by hand (Mentors CRM, Students CRM) ----------
   The admin types plain text; it is escaped, line breaks are kept and web links become clickable. Replies go to the admin who sent it. */
const linkify = t => esc(t).replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g, u => `<a href="${u}" style="color:${BRAND}">${u}</a>`);
const bodyOf = text => String(text || '').replace(/\r\n?/g, '\n').trim().split(/\n{2,}/).map(par => p(linkify(par).replace(/\n/g, '<br>'))).join('');
const custom = async ({ to, subject, text, replyTo, attachments, key }) => {
  const foot = `Sent by the Chaatro team. You can reply to this e-mail. Chaatro, <a href="${SITE}" style="color:${BRAND}">chaatro.com</a>`;
  return send({ to, subject, html: frame(subject, bodyOf(text), foot), key, replyTo, attachments });
};

/* one sample of each message with made-up details, to a single address, so the owner can see exactly what people get */
const samples = async to => {
  const u = { name: 'Sobuj', email: to }, c = { bn: 'Sample course: Physics', en: 'Sample course: Physics' };
  const out = [];
  out.push(await receipt('SAMPLE-TXN', { o: { txn: 'SAMPLE-TXN', amount: 2500, gateway: 'eps', status: 'SUCCESS' }, u, c }));
  out.push(await dueSoon({ userId: 'x', cid: 'sample', title: c, amount: 1200, date: '2026-12-20', pre: { u } }));
  out.push(await teacherApproved({ email: to, name: u.name }));
  out.push(await teacherRejected({ email: to, name: u.name }));
  out.push(await courseLive({ cid: 'sample', teacherId: 'x', pre: { u, c } }));
  return out;
};
/* ---------- 7. free introductory (demo) classes: booked, 15 minutes before, moved, cancelled ---------- */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (date, time, mins) => {
  const d = new Date(date + 'T00:00:00Z'), h = +time.slice(0, 2), ap = h >= 12 ? 'PM' : 'AM';
  return DAYS[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + ' at ' + ((h % 12) || 12) + ':' + time.slice(3) + ' ' + ap + ' (Bangladesh time), ' + mins + ' minutes';
};
/* one mail to the student and one to the mentor. b is the booking row (see server/demo.js). The class link is never written in a mail:
   each mail sends the person to their Chaatro dashboard, where "Join now" opens the class and notes that they came. A class counts as
   held only when both people pressed Join now. The mentor's mail has no student phone or e-mail. */
const demoMail = async (kind, b) => {
  try {
    if (!on() || !b) return false;
    const sDash = SITE + '/#s-home', tDash = SITE + '/#t-demo', course = esc((b.ctitle && (b.ctitle.en || b.ctitle.bn)) || 'your course');
    const at = esc(when(b.date, b.time, b.mins)), old = b.before ? esc(when(b.before.date, b.before.time, b.mins)) : '';
    const sN = esc(first(b.sname) || 'there'), tN = esc(first(b.tname) || 'there');
    const how = 'Your class link is on your Chaatro dashboard. From 15 minutes before the class, open your dashboard and press <b>Join now</b>. The class counts as completed only when both the mentor and the student have pressed Join now.';
    const T = {
      booked: { sub: 'Your free introductory class is booked', head: 'Introductory class booked',
        s: p(`Hi ${sN}, your free introductory class with <b>${esc(b.tname)}</b> is booked.`) + p(`<b>${at}</b><br>Course you are interested in: ${course}`) + p(how) + btn(sDash, 'Go to dashboard'),
        t: p(`Hi ${tN}, <b>${esc(b.sname)}</b> booked a free introductory class with you.`) + p(`<b>${at}</b><br>Interested in: ${course}`) + p(how) + btn(tDash, 'Go to dashboard') },
      reminder: { sub: 'Your introductory class starts in 15 minutes', head: 'Starting in 15 minutes',
        s: p(`Hi ${sN}, your free introductory class with <b>${esc(b.tname)}</b> starts in about 15 minutes.`) + p(`<b>${at}</b><br>Course: ${course}`) + p('Open your dashboard now and press <b>Join now</b>. The class counts as completed only when both of you have pressed Join now.') + btn(sDash, 'Go to dashboard'),
        t: p(`Hi ${tN}, your introductory class with <b>${esc(b.sname)}</b> starts in about 15 minutes.`) + p(`<b>${at}</b><br>Interested in: ${course}`) + p('Open your dashboard now and press <b>Join now</b>. The class counts as completed only when both of you have pressed Join now.') + btn(tDash, 'Go to dashboard') },
      moved: { sub: 'Your introductory class time has changed', head: 'Class time changed',
        s: p(`Hi ${sN}, ${esc(b.tname)} moved your free introductory class.`) + p(`New time: <b>${at}</b>${old ? `<br>Earlier: ${old}` : ''}`) + p(how) + btn(sDash, 'Go to dashboard'),
        t: p(`Hi ${tN}, you moved the introductory class with <b>${esc(b.sname)}</b>.`) + p(`New time: <b>${at}</b>${old ? `<br>Earlier: ${old}` : ''}`) + btn(tDash, 'Go to dashboard') },
      cancelled: { sub: 'Your introductory class was cancelled', head: 'Class cancelled',
        s: p(`Hi ${sN}, the free introductory class with <b>${esc(b.tname)}</b> on ${at} was cancelled${b.by === 'student' ? ' (by you)' : b.by === 'mentor' ? ' by the mentor' : ''}.`) + p('You can book another time from the mentor\'s profile on Chaatro.') + btn(SITE + '/#courses', 'Browse courses'),
        t: p(`Hi ${tN}, the introductory class with <b>${esc(b.sname)}</b> on ${at} was cancelled${b.by === 'student' ? ' by the student' : b.by === 'mentor' ? ' (by you)' : ''}.`) + btn(tDash, 'Go to dashboard') },
    }[kind];
    if (!T) return false;
    /* one key per booking, message and time: a repeat run (or a double click) can never send the same mail twice */
    const k = 'demo-' + kind + '-' + b.id + '-' + b.date + b.time;
    const [a, c] = await Promise.all([
      send({ to: b.semail, subject: T.sub, html: frame(T.head, T.s), key: k + '-s' }),
      send({ to: b.temail, subject: T.sub + ': ' + String(b.sname || '').slice(0, 60), html: frame(T.head, T.t), key: k + '-t' })]);
    return a || c;
  } catch (e) { console.error('demo mail', String(e.message || e)); return false; }
};

/* ---------- affiliate partners (server/affiliate.js) ----------
   kind: applied | approved | rejected | payoutAsked | payoutPaid | payoutRejected | promoted | mgrPaid (the last two: affiliate managers).  d = { name, email, ref, code, reason, amount, text, payMethod, payNumber, id }.
   The applicant / partner gets a message for every kind except payoutAsked; the reviewers (ADMIN_NOTIFY) get "applied" and "payoutAsked".
   An NID number or picture is never put in a mail. */
const affiliateMail = async (kind, d) => {
  try {
    if (!on() || !d) return false;
    const nm = esc(first(d.name) || 'there'), dashUrl = SITE + '/#affiliate', adminUrl = SITE + '/#a-affiliates';
    const PAY = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', bank: 'Bank account' }, to = esc((PAY[d.payMethod] || d.payMethod || '') + (d.payNumber ? ' · ' + d.payNumber : ''));
    const U = {
      applied: { sub: 'We received your affiliate partner application', head: 'Application received',
        html: p(`Hi ${nm}, thank you for applying to become a Chaatro.com affiliate partner.`) + p(`Your reference is <b>${esc(d.ref)}</b>. We are checking your details and will write to you when it is decided.`) + btn(SITE + '/#become-affiliate', 'See my application') },
      approved: { sub: 'You are now a Chaatro.com affiliate partner', head: 'Welcome, partner',
        html: p(`Hi ${nm}, your application was approved. You are now a Chaatro.com affiliate partner.`) + p(`Your partner code is <b>${esc(d.code)}</b>. Your own link and QR code are on your dashboard. A student who opens them and logs in stays your student, and you earn a commission on that student's first payment.`) + btn(dashUrl, 'Open my partner dashboard') },
      rejected: { sub: 'About your affiliate partner application', head: 'Application not accepted',
        html: p(`Hi ${nm}, we could not accept your affiliate partner application.`) + p(`Reason: ${esc(d.reason)}`) + p('You may correct it and apply again.') + btn(SITE + '/#become-affiliate', 'Apply again') },
      payoutPaid: { sub: 'Your commission has been paid', head: 'Withdrawal paid',
        html: p(`Hi ${nm}, we have paid your withdrawal of <b>${taka(d.amount)}</b>.`) + p(`Sent to: ${to}<br>Transfer reference: <b>${esc(d.text)}</b>`) + btn(dashUrl, 'Open my partner dashboard') },
      promoted: { sub: 'You are now a Chaatro.com affiliate manager', head: 'You are an affiliate manager',
        html: p(`Hi ${nm}, you have been made an affiliate manager at Chaatro.com.`) + p(`Your manager code is <b>${esc(d.code)}</b>. Your manager link and QR code are on your dashboard, under the "Affiliate manager" tab. Anyone who applies as a partner through them, or types your code in the application, becomes your partner.`) + p('You are still a partner too: your own link and commission work as before.') + btn(dashUrl, 'Open my dashboard') },
      mgrPaid: { sub: 'Your manager commission has been paid', head: 'Manager commission paid',
        html: p(`Hi ${nm}, we have paid your manager commission of <b>${taka(d.amount)}</b>.`) + p(`Sent to: ${to}<br>Transfer reference: <b>${esc(d.text)}</b>`) + btn(dashUrl, 'Open my dashboard') },
      payoutRejected: { sub: 'About your withdrawal request', head: 'Withdrawal not paid',
        html: p(`Hi ${nm}, your withdrawal request of <b>${taka(d.amount)}</b> was not paid.`) + p(`Reason: ${esc(d.text)}`) + p('The amount is back in your balance.') + btn(dashUrl, 'Open my partner dashboard') },
    }[kind];
    const ADM = {
      applied: { sub: 'New affiliate partner application: ' + String(d.name || '').slice(0, 80), head: 'New affiliate partner application',
        html: p('A new affiliate partner application is waiting for review.') + p(`Name: <b>${esc(d.name)}</b><br>E-mail: ${esc(d.email)}<br>Reference: ${esc(d.ref)}`) + btn(adminUrl, 'Open affiliate partners') },
      payoutAsked: { sub: 'Affiliate withdrawal request: ' + taka(d.amount) + ' · ' + String(d.name || '').slice(0, 60), head: 'Withdrawal request',
        html: p(`<b>${esc(d.name)}</b> (${esc(d.code)}) asked to withdraw <b>${taka(d.amount)}</b>.`) + p(`Send to: ${to}`) + p('After sending the money, mark the request Paid with the transfer reference.') + btn(adminUrl, 'Open withdrawal requests') },
    }[kind];
    const k = 'aff-' + kind + '-' + String(d.id || d.ref || d.code || '').slice(0, 60);
    const jobs = [];
    if (U) jobs.push(send({ to: d.email, subject: U.sub, html: frame(U.head, U.html), key: k + '-u' }));
    if (ADM) for (const a of adminList()) jobs.push(send({ to: a, subject: ADM.sub, html: frame(ADM.head, ADM.html), key: k + '-a-' + a }));
    return (await Promise.all(jobs)).some(Boolean);
  } catch (e) { console.error('affiliate mail', String(e.message || e)); return false; }
};

/* Professional services (server/pro.js): the applicant hears when the application arrives and when it is decided; the admins hear of a new one. */
const proMail = async (kind, d) => {
  try {
    if (!on() || !d) return false;
    const nm = esc(first(d.name) || 'there'), pageUrl = SITE + '/#professional', adminUrl = SITE + '/#a-professionals';
    const U = {
      applied: { sub: 'We received your professional application', head: 'Application received',
        html: p(`Hi ${nm}, thank you for applying to offer your services on Chaatro.com.`) + p(`Your reference is <b>${esc(d.ref)}</b>. We are checking your details and documents and will write to you when it is decided.`) + btn(pageUrl, 'See my application') },
      approved: { sub: 'Your professional account is approved', head: 'You are approved',
        html: p(`Hi ${nm}, your application was approved. Your Chaatro.com account is now a professional account.`) + p('Log in to see the next steps for setting up your services.') + btn(pageUrl, 'Open my professional page') },
      rejected: { sub: 'About your professional application', head: 'Application not accepted',
        html: p(`Hi ${nm}, we could not accept your professional application.`) + p(`Reason: ${esc(d.reason)}`) + p('You may correct it and apply again.') + btn(SITE + '/#become-professional', 'Apply again') },
    }[kind];
    if (!U) return false;
    const jobs = [d.email ? send({ to: d.email, subject: U.sub, html: frame(U.head, U.html), key: 'pro-' + kind + '-' + String(d.id || d.ref || '') }) : Promise.resolve(false)];
    if (kind === 'applied') for (const a of adminList()) jobs.push(send({ to: a, subject: 'New professional application: ' + String(d.name || '').slice(0, 80),
      html: frame('New professional application', p(`<b>${esc(d.name)}</b> applied as <b>${esc(d.profession || '')}</b>. Reference ${esc(d.ref)}.`) + btn(adminUrl, 'Review it')), key: 'pro-admin-' + String(d.ref || '') + '-' + a }));
    const r = await Promise.all(jobs); return r.some(Boolean);
  } catch (e) { return false; }
};
/* Webinars (server/webinar.js).
   kind: registered (confirmation, no link yet) | registeredLink (registered after the link went out) | link (the reminder with the
   join link, to everyone registered) | host (the link and the head-count, to the host mentor) | asked (a mentor sent a webinar for
   approval: to the admins) | approved | rejected (the decision, to the mentor).
   d: { name, email, id, title, date, time, dur, mentorName, mailMin, link, regs } */
const webinarMail = async (kind, d) => {
  try {
    if (!on() || !d) return false;
    const nm = esc(first(d.name) || 'there'), page = SITE + (d.path || '/webinars');
    const when = (() => { const t = new Date(d.date + 'T' + d.time + ':00+06:00'); return isFinite(t) ? t.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }) + ' (Bangladesh time)' : d.date + ' ' + d.time; })();
    const card = p(`<b>${esc(d.title)}</b><br>${esc(when)}${d.mentorName ? '<br>With ' + esc(d.mentorName) : ''}<br>About ${esc(d.dur)} minutes`);
    const before = Number(d.mailMin) >= 120 ? Math.round(Number(d.mailMin) / 60) + ' hours' : (Number(d.mailMin) || 60) + ' minutes';
    /* a webinar held in the site's own classroom: the link opens it after login, from 15 minutes before the start */
    const ownRoom = /\/classroom\?w=/.test(String(d.link || ''));
    const personal = /[?&]k=/.test(String(d.link || ''));   /* a link with the person's own key: no login needed */
    const roomNote = !ownRoom ? '' : d.zoom
      ? 'The webinar runs on Zoom. Open the link' + (personal ? '' : ' and log in with the same account you registered with') + ', and it takes you there. The link works from 15 minutes before the start.'
      : personal ? 'The webinar runs on our own website, so you need no other app and no login. The room opens 15 minutes before the start. This link is personal: please do not forward it.'
        : 'The webinar runs on our own website, so you need no other app. Open the link and log in with the same account you registered with. The room opens 15 minutes before the start.';
    const join = d.link ? btn(d.link, 'Join the webinar') + p(`If the button does not open, copy this link: <br><span style="word-break:break-all">${esc(d.link)}</span>`)
      + (roomNote ? p(roomNote) : '') : '';
    const U = {
      registered: { sub: 'You are registered: ' + String(d.title || '').slice(0, 90), head: 'You are registered',
        html: p(`Hi ${nm}, your place in this free webinar is confirmed.`) + card + p(`We will e-mail you the joining link about <b>${esc(before)}</b> before it starts. Please keep an eye on this inbox (and the spam folder).`) + btn(page, 'See the webinar') },
      registeredLink: { sub: 'Your joining link: ' + String(d.title || '').slice(0, 90), head: 'You are registered',
        html: p(`Hi ${nm}, your place in this free webinar is confirmed. It starts soon, so here is your joining link.`) + card + join },
      link: { sub: 'Starting soon: ' + String(d.title || '').slice(0, 90), head: 'Your webinar starts soon',
        html: p(`Hi ${nm}, the webinar you registered for starts soon. Here is your joining link.`) + card + join + p('Please join a few minutes early. The session is free.') },
      host: { sub: 'Your webinar starts soon: ' + String(d.title || '').slice(0, 90), head: 'Your webinar starts soon',
        html: p(`Hi ${nm}, you are hosting this webinar.`) + card + p(`Registered so far: <b>${esc(d.regs || 0)}</b>. Everyone registered has been sent the same link.`) + join + btn(SITE + '/#portal', 'Open my portal') },
    }[kind];
    if (kind === 'asked') {   /* one mail to each admin */
      const html = frame('A webinar is waiting for approval', p(`${esc(d.name || 'A mentor')} has sent a webinar for approval.`) + card + btn(SITE + '/#a-webinars', 'Open Webinars in the admin panel'));
      let any = false; for (const to of adminList()) { if (await send({ to, subject: 'Webinar waiting for approval: ' + String(d.title || '').slice(0, 80), html, key: 'wb-asked-' + String(d.id || '') + '-' + to })) any = true; }
      return any;
    }
    if (!d.email) return false;
    const V = {
      approved: { sub: 'Your webinar is approved: ' + String(d.title || '').slice(0, 80), head: 'Your webinar is live',
        html: p(`Hi ${nm}, your webinar has been approved and is now on the website. People can register from its page.`) + card + btn(page, 'Open the webinar page') + p(`Share this link: <br><span style="word-break:break-all">${esc(page)}</span>`) },
      rejected: { sub: 'About your webinar: ' + String(d.title || '').slice(0, 80), head: 'Your webinar needs a change',
        html: p(`Hi ${nm}, your webinar was not approved yet.`) + card + p(`<b>Reason:</b> ${esc(d.reason || '')}`) + p('You can correct it in your portal and send it again.') + btn(SITE + '/#t-webinars', 'Open my webinars') },
    }[kind];
    if (V) return await send({ to: d.email, subject: V.sub, html: frame(V.head, V.html), key: 'wb-' + kind + '-' + String(d.id || '') });
    if (!U) return false;
    return await send({ to: d.email, subject: U.sub, html: frame(U.head, U.html), key: 'wb-' + kind + '-' + String(d.id || '') + (d.round ? '-r' + d.round : '') });
  } catch (e) { return false; }
};
/* about half an hour before a class: one mail to the mentor and to each student, with a button straight into the class
   (the link is the site's own classroom address; it asks for login, then opens the class) */
const t12m = t => { const m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); if (!m) return String(t || ''); const h = +m[1]; return ((h % 12) || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); };
const classMail = async d => {
  try {
    if (!on() || !d || !d.to) return '';
    const title = esc(d.title || 'your course'), when = esc(t12m(d.time)) + ' (Bangladesh time)';
    const body = p(`Hello${d.name ? ' ' + esc(String(d.name).split(' ')[0]) : ''},`)
      + p(d.mentor ? `Your class of <b>${title}</b> starts at <b>${when}</b>. Your students get this reminder too.` : `Your class of <b>${title}</b> starts at <b>${when}</b> and lasts about ${Number(d.mins) || 60} minutes.`)
      + btn(d.link, d.mentor ? 'Start the class' : 'Join the class')
      + p('The button works from 15 minutes before the class. It asks you to log in to ছাত্র.com with your own account, then takes you straight into the class.')
      + p(`If the button does not open, copy this link: <br><span style="word-break:break-all">${esc(d.link)}</span>`);
    return send({ to: d.to, subject: (d.mentor ? 'Your class starts soon: ' : 'Class reminder: ') + String(d.title || 'your course').slice(0, 80) + ' at ' + t12m(d.time), html: frame('Your class starts soon', body), key: d.key, at: d.at, wantId: true });
  } catch (e) { console.error('class mail', String(e.message || e)); return ''; }
};
module.exports = { cancelKept, classMail, webinarMail, proMail, affiliateMail, demoMail, samples, on, send, custom, bodyOf, receipt, dueSoon, teacherApproved, teacherRejected, courseLive, newApplication, newContact, adminList, frame, plain };
