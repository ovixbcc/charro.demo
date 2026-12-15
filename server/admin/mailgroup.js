/* "Email a group": one message to every mentor in a group (Super and Academic admins).

   GET  /api/admin/mailgroup                -> { groups: [{ key, label, count }] }
   GET  /api/admin/mailgroup?group=<key>    -> { group, label, count, sample: [{ name, email }] (first 10) }
   POST /api/admin/mailgroup  { group, subject, message, files?, key, test?: true, offset?, force?, sent?, failed? }
        test: true  -> one mail to the admin's own address only (the {name} is the admin's), nothing else happens.
        otherwise   -> sends one BATCH (BATCH people, starting at offset) and answers { sent, failed, next, total, done }.
                       The page calls it again with offset = next until done. Each person gets their own mail (never a shared "To" list);
                       the Idempotency-Key is per person and per press of Send, so a retry or a double click cannot send twice.

   The groups (mentors only):
     not_applied    signed in from "Become a mentor" but never sent the application (the "Not applied yet" tab)
     pending        application sent, waiting for a decision
     approved_idle  approved mentors with no live course yet
     approved_live  approved mentors with at least one live course
     rejected       rejected applicants who are not mentors now

   Rules: the list is rebuilt from the database on every batch (nothing the browser sends decides who gets a mail); an address is used once
   even if a person appears twice; accounts that are not students/teachers are never mailed; the same group + subject within 24 hours is
   refused unless force is sent; the start and the end of every send are written to the decision log (admin_history, collection admin_group_emails).
   The message is plain text; "{name}" becomes the person's first name; a short "write to hello@chaatro.com if you do not want these" line is added. */
const SB = require('../../api/_sb');
const { requireRole } = require('../../api/_auth');
const MAIL = require('../mail');
const INTENT = require('./_intent');
const crypto = require('crypto');
const enc = encodeURIComponent;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const BATCH = 8, CAP = 2000, MAX_MSG = 5000, MAX_SUBJECT = 150, DAY = 86400000;
const fail = (res, s, code) => res.status(s).json({ ok: false, code });

const GROUPS = [
  { key: 'not_applied', label: 'Not applied yet (signed in, no application)' },
  { key: 'pending', label: 'Applied, waiting for a decision' },
  { key: 'approved_idle', label: 'Approved mentors with no live course yet' },
  { key: 'approved_live', label: 'Approved mentors with a live course' },
  { key: 'rejected', label: 'Rejected applicants' },
];
const first = n => String(n || '').trim().split(/\s+/)[0] || '';
const pagedAll = async path => { const out = []; for (let lo = 0; lo < CAP * 3; lo += 1000) { const r = await SB.restPage(path, lo, lo + 999); if (!r) return null; out.push(...r.rows); if (r.rows.length < 1000) break; } return out; };

/* -> [{ name, email }] sorted by address, or null when the database cannot be read */
const members = async key => {
  const seen = new Set(), out = [];
  const add = (name, email) => { const e = String(email || '').trim().toLowerCase(); if (!EMAIL.test(e) || seen.has(e)) return; seen.add(e); out.push({ name: String(name || '').trim(), email: e }); };
  if (key === 'not_applied') { const l = await INTENT(CAP); if (l === null) return null; l.forEach(r => add(r.name, r.email)); }
  else if (key === 'pending' || key === 'rejected') {
    const apps = await pagedAll('teacher_applications?review_status=eq.' + key + '&select=user_id,full_name,email&order=created_at.desc'); if (!apps) return null;
    const mentors = await pagedAll('profiles?role=eq.teacher&select=email'); if (!mentors) return null;
    const isMentor = new Set(mentors.map(m => String(m.email || '').toLowerCase()));
    apps.forEach(a => { if (!isMentor.has(String(a.email || '').toLowerCase())) add(a.full_name, a.email); });
  } else if (key === 'approved_idle' || key === 'approved_live') {
    const [mentors, courses] = await Promise.all([pagedAll('profiles?role=eq.teacher&select=id,full_name,email&order=created_at.asc'), pagedAll('admin_records?collection=eq.courses&deleted_at=is.null&select=data&order=created_at.asc')]);
    if (!mentors || !courses) return null;
    const live = new Set(); courses.forEach(c => { const d = c && c.data; if (d && !d.removed && d.state === 'live' && d.teacher) live.add(d.teacher); });
    mentors.forEach(m => { if ((key === 'approved_live') === live.has(m.id)) add(m.full_name, m.email); });
  } else return undefined;
  return out.sort((a, b) => a.email < b.email ? -1 : 1).slice(0, CAP);
};

const MAIL_FILES = require('./email');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const who = await requireRole(req, res, ['admin'], ['super', 'academic']); if (!who) return;
  const me = String((who.user && who.user.email) || '').trim();
  const q = req.query || {};

  if (req.method === 'GET') {
    const k = String(q.group || '');
    if (!k) {
      const groups = [];
      for (const g of GROUPS) { const m = await members(g.key); if (m === null) return fail(res, 503, 'DB_ERROR'); groups.push({ key: g.key, label: g.label, count: m.length }); }
      return res.status(200).json({ ok: true, groups, mail: MAIL.on() });
    }
    const g = GROUPS.find(x => x.key === k); if (!g) return fail(res, 400, 'BAD_GROUP');
    const m = await members(k); if (m === null) return fail(res, 503, 'DB_ERROR');
    return res.status(200).json({ ok: true, group: k, label: g.label, count: m.length, sample: m.slice(0, 10) });
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return fail(res, 405, 'METHOD'); }

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  b = b && typeof b === 'object' ? b : {};
  const g = GROUPS.find(x => x.key === String(b.group || '')); if (!g) return fail(res, 400, 'BAD_GROUP');
  const subject = String(b.subject || '').replace(/[\r\n]+/g, ' ').trim(), message = String(b.message || '').trim();
  if (subject.length < 2 || subject.length > MAX_SUBJECT) return fail(res, 400, 'BAD_SUBJECT');
  if (message.length < 2 || message.length > MAX_MSG) return fail(res, 400, 'BAD_MESSAGE');
  const fl = MAIL_FILES.readFiles(b.files); if (fl.code) return fail(res, 400, fl.code);
  if (!MAIL.on()) return fail(res, 503, 'MAIL_OFF');
  const body = (nm) => message.replace(/\{name\}/gi, () => nm || 'there') + '\n\n--\nIf you would rather not get messages like this, write to hello@chaatro.com and we will stop.';
  const attachments = fl.files.map(f => ({ filename: f.filename, content: f.content }));
  const replyTo = EMAIL.test(me) ? me : '';
  const key = /^[A-Za-z0-9_-]{8,60}$/.test(String(b.key || '')) ? String(b.key) : '';

  if (b.test === true) {   /* a trial to the admin's own address only */
    if (!EMAIL.test(me)) return fail(res, 422, 'NO_EMAIL');
    const ok = await MAIL.custom({ to: me, subject: '[TEST] ' + subject, text: body(first((who.user && who.user.name) || '') || 'Test'), replyTo, attachments });
    return ok ? res.status(200).json({ ok: true, test: true, to: me }) : fail(res, 502, 'SEND_FAILED');
  }
  if (!key) return fail(res, 400, 'BAD_KEY');
  const list = await members(g.key); if (list === null) return fail(res, 503, 'DB_ERROR');
  const total = list.length; if (!total) return fail(res, 422, 'EMPTY_GROUP');
  const off = Math.max(0, Math.min(total, parseInt(b.offset, 10) || 0));

  if (off === 0 && b.force !== true) {   /* the same words to the same group within 24 hours is almost always a mistake */
    const since = new Date(Date.now() - DAY).toISOString();
    const recent = await SB.rest('admin_history?collection=eq.admin_group_emails&action=eq.create&at=gte.' + enc(since) + '&data->>group=eq.' + enc(g.key) + '&data->>subject=eq.' + enc(subject) + '&select=id&limit=1');
    if (Array.isArray(recent) && recent[0]) return fail(res, 409, 'RECENT_DUPLICATE');
  }
  const log = async (action, extra) => { try { await SB.insertRow('admin_history', { collection: 'admin_group_emails', record_id: key, action, by_user: (who.user && who.user.id) || null, data: Object.assign({ group: g.key, label: g.label, subject, from: me }, extra) }); } catch (e) { console.error('group mail log', String(e.message || e)); } };
  if (off === 0) await log('create', { people: total, chars: message.length, files: fl.files.map(f => f.filename + ' (' + f.bytes + ' bytes)') });

  const slice = list.slice(off, off + BATCH);
  const results = await Promise.all(slice.map(m => MAIL.custom({ to: m.email, subject, text: body(first(m.name)), replyTo, attachments,
    key: 'admgrp-' + key + '-' + crypto.createHash('sha1').update(m.email).digest('hex').slice(0, 16) })));
  const sent = results.filter(Boolean).length, failed = results.length - sent, next = off + slice.length, done = next >= total;
  const tS = Math.max(0, Math.min(total, (parseInt(b.sent, 10) || 0))) + sent, tF = Math.max(0, Math.min(total, (parseInt(b.failed, 10) || 0))) + failed;
  if (done) await log('update', { people: total, sent: tS, failed: tF });
  res.status(200).json({ ok: true, sent, failed, next, total, done, failedTo: slice.filter((m, i) => !results[i]).map(m => m.email) });
};
