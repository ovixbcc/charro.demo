/* Per-teacher Zoom integration (Server-to-Server OAuth). Credentials live in teacher_integrations and NEVER leave
   the server. Given a teacher id we can mint a short-lived Zoom token and create a meeting, returning only its join URL.
   All calls fail soft: a missing/!ok config returns a code the caller turns into a friendly message. */
const SB = require('../api/_sb');
const TF = require('../api/_fetch');
const enc = encodeURIComponent;

async function creds(tid) {
  if (!tid) return null;
  const r = await SB.rest('teacher_integrations?teacher_id=eq.' + enc(tid) + '&select=zoom_account_id,zoom_client_id,zoom_client_secret&limit=1');
  return (Array.isArray(r) && r[0]) ? r[0] : null;
}
const configured = c => !!(c && c.zoom_account_id && c.zoom_client_id && c.zoom_client_secret);
async function hasConfig(tid) { return configured(await creds(tid)); }

async function token(c) {
  const basic = Buffer.from(c.zoom_client_id + ':' + c.zoom_client_secret).toString('base64');
  const r = await TF.timedFetch('https://zoom.us/oauth/token?grant_type=account_credentials&account_id=' + enc(c.zoom_account_id), { method: 'POST', headers: { Authorization: 'Basic ' + basic } });
  if (!r.ok) throw Object.assign(new Error('ZOOM_AUTH ' + r.status), { code: 'ZOOM_AUTH' });
  const j = await r.json();
  if (!j || !j.access_token) throw Object.assign(new Error('ZOOM_AUTH no token'), { code: 'ZOOM_AUTH' });
  return j.access_token;
}

/* create one meeting for a teacher. opt: { topic, startISO, duration }. -> { ok, join_url, id } | { ok:false, code } */
async function createMeeting(tid, opt) {
  const c = await creds(tid);
  if (!configured(c)) return { ok: false, code: 'ZOOM_NOT_CONFIGURED' };
  try {
    const tk = await token(c);
    const r = await TF.timedFetch('https://api.zoom.us/v2/users/me/meetings', {
      method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: String(opt.topic || 'Class').slice(0, 200), type: 2, start_time: opt.startISO, duration: opt.duration || 60, timezone: 'Asia/Dhaka', settings: { join_before_host: true, waiting_room: false, approval_type: 2 } }),
    });
    if (!r.ok) return { ok: false, code: 'ZOOM_FAILED' };
    const j = await r.json();
    return { ok: true, join_url: j.join_url || '', id: String(j.id || '') };
  } catch (e) { return { ok: false, code: e.code || 'ZOOM_FAILED' }; }
}

/* save/update a teacher's Zoom credentials. The secret is overwritten only when a new one is supplied. */
async function saveConfig(tid, byUid, data) {
  if (!tid) return { ok: false };
  const ex = await SB.rest('teacher_integrations?teacher_id=eq.' + enc(tid) + '&select=teacher_id&limit=1');
  if (ex === null) return { ok: false };
  const patch = { updated_at: new Date().toISOString(), updated_by: byUid || null };
  if (data.account_id != null) patch.zoom_account_id = String(data.account_id).trim().slice(0, 120) || null;
  if (data.client_id != null) patch.zoom_client_id = String(data.client_id).trim().slice(0, 200) || null;
  if (data.client_secret != null && String(data.client_secret).trim()) patch.zoom_client_secret = String(data.client_secret).trim().slice(0, 400);
  const ok = ex.length
    ? (await SB.patchRows('teacher_integrations?teacher_id=eq.' + enc(tid), patch)) === true
    : (await SB.write('POST', 'teacher_integrations', Object.assign({ teacher_id: tid }, patch))).ok === true;
  return { ok };
}

/* status for the UI — the secret is NEVER returned, only whether it is set */
async function status(tid) {
  const c = await creds(tid);
  return { configured: configured(c), account_id: (c && c.zoom_account_id) || '', client_id: (c && c.zoom_client_id) || '' };
}

module.exports = { createMeeting, hasConfig, saveConfig, status, configured };
