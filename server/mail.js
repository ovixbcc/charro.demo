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
const SITE = 'https://chaatro.com';
const SUPPORT = 'hello@chaatro.com';
const on = () => !!ev('RESEND_API_KEY');
const from = () => ev('MAIL_FROM') || 'Chaatro <no-reply@chaatro.com>';

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const first = n => String(n || '').trim().split(/\s+/)[0] || '';

/* ---------- the shared frame: small logo on top, white body, plain footer ---------- */
const BRAND = '#6d4bd8';
const frame = (title, body) => `<!doctype html><html><body style="margin:0;background:#f4f2fb;font-family:Arial,Helvetica,sans-serif;color:#1f1a33">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2fb;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e6e1f5">
<tr><td style="padding:18px 24px;border-bottom:3px solid ${BRAND}"><a href="${SITE}" style="text-decoration:none"><img src="${SITE}/img/logo.png" alt="Chaatro" height="30" style="height:30px;width:auto;vertical-align:middle;border:0"></a></td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.6"><h2 style="margin:0 0 14px;font-size:19px;color:#1f1a33">${esc(title)}</h2>${body}</td></tr>
<tr><td style="padding:14px 24px;background:#faf9fe;font-size:12px;color:#6b6585;border-top:1px solid #eee9f8">This is an automated message from Chaatro. Questions? Write to <a href="mailto:${SUPPORT}" style="color:${BRAND}">${SUPPORT}</a></td></tr>
</table></td></tr></table></body></html>`;

const p = s => `<p style="margin:0 0 12px">${s}</p>`;
const btn = (href, label) => `<p style="margin:18px 0"><a href="${esc(href)}" style="background:${BRAND};color:#fff;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:bold;display:inline-block">${esc(label)}</a></p>`;
const hr = '<hr style="border:0;border-top:1px solid #eee9f8;margin:18px 0">';
const ol = items => `<ol style="margin:0 0 12px;padding-left:20px">${items.map(x => `<li style="margin:0 0 6px">${x}</li>`).join('')}</ol>`;
const taka = n => '৳' + Number(n || 0).toLocaleString('en-US');

/* plain-text twin of the page, for mail programs that do not show HTML */
const plain = html => String(html).replace(/<\/(p|li|h2|tr)>/g, '\n').replace(/<br\s*\/?>/g, '\n').replace(/<hr[^>]*>/g, '\n----\n').replace(/<a [^>]*href="([^"]+)"[^>]*>([^<]*)<\/a>/g, '$2 ($1)').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();

/* ---------- the provider call ---------- */
const send = async ({ to, subject, html, key }) => {
  try {
    if (!on() || !EMAIL.test(String(to || ''))) return false;
    const headers = { Authorization: 'Bearer ' + ev('RESEND_API_KEY'), 'Content-Type': 'application/json' };
    if (key) headers['Idempotency-Key'] = String(key).slice(0, 250);
    const r = await TF.timedFetch('https://api.resend.com/emails', { method: 'POST', headers, body: JSON.stringify({ from: from(), to: [to], reply_to: SUPPORT, subject, html, text: plain(html) }) }, 8000);
    if (!r.ok) { console.error('mail failed', r.status, (await r.text()).slice(0, 200)); return false; }
    return true;
  } catch (e) { console.error('mail error', String(e.message || e)); return false; }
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

/* ---------- 2. instalment reminder (student), 7 days before ---------- */
const dueSoon = async ({ userId, cid, title, amount, date, pre }) => {
  try {
    if (!on()) return false;
    const u = pre ? pre.u : await profileOf(userId); if (!u || !u.email) return false;
    const t = title && typeof title === 'object' ? { bn: title.bn || title.en || '', en: title.en || title.bn || '' } : { bn: String(title || ''), en: String(title || '') };
    const n = esc(first(u.name) || 'there'), amt = taka(amount), d = esc(date);
    const body = p(`Hi ${n}, your next instalment of ${amt} for <b>${esc(t.en)}</b> is due on <b>${d}</b>.`)
      + p('Pay on time to keep your classes open.') + btn(SITE + '/#portal', 'Pay now');
    return await send({ to: u.email, subject: 'Instalment due on ' + date + ': ' + (t.en || t.bn), html: frame('Instalment due', body), key: pre ? null : 'due-' + userId + '-' + cid + '-' + date });
  } catch (e) { console.error('due mail', String(e.message || e)); return false; }
};

/* ---------- 3. teacher approved: welcome + the whole onboarding guide in one mail ---------- */
const teacherApproved = async ({ appId, email, name }) => {
  try {
    if (!on()) return false;
    const n = esc(first(name) || 'there');
    const en = ol([
      '<b>Sign in</b> to the teacher portal.',
      '<b>Complete your profile:</b> photo, subjects, bio and education. Your verified application photo stays as your profile picture.',
      '<b>Connect Zoom</b> so class meeting links are created for you.',
      '<b>Create your first course:</b> program, subject, price, weekly schedule and description.',
      '<b>Choose your formats:</b> one-to-one, group or both, and whether students can pay in instalments.',
      '<b>Go live:</b> an admin reviews the course, and you get an e-mail the moment it is live.',
      '<b>Teach and get paid:</b> run classes from the portal, take attendance, track earnings and request payouts.']);
    const body = p(`Hi ${n}, congratulations. Your teacher application is approved and you are now a Chaatro teacher. Here is how to get your first class running:`) + en
      + btn(SITE + '/#portal', 'Open teacher portal')
      + p(`Need help? Write to <a href="mailto:${SUPPORT}" style="color:${BRAND}">${SUPPORT}</a>.`);
    return await send({ to: email, subject: 'Congratulations, you are now a Chaatro teacher', html: frame('Welcome to Chaatro', body), key: appId ? 'tapproved-' + appId : null });
  } catch (e) { console.error('approved mail', String(e.message || e)); return false; }
};

/* ---------- 4. teacher rejected ---------- */
const teacherRejected = async ({ appId, email, name }) => {
  try {
    if (!on()) return false;
    const n = esc(first(name) || 'there');
    const body = p(`Hi ${n}, thank you for applying. We are unable to approve your application at this time.`)
      + p(`If you think this is a mistake, write to <a href="mailto:${SUPPORT}" style="color:${BRAND}">${SUPPORT}</a>.`);
    return await send({ to: email, subject: 'Update on your Chaatro teacher application', html: frame('Application update', body), key: appId ? 'trejected-' + appId : null });
  } catch (e) { console.error('rejected mail', String(e.message || e)); return false; }
};

/* ---------- 5. a course went live (teacher) ---------- */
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

module.exports = { samples, on, send, receipt, dueSoon, teacherApproved, teacherRejected, courseLive, frame, plain };
